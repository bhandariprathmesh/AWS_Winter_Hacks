import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, MapPin, Sprout } from 'lucide-react';
import EmailVerificationNotice from '../components/EmailVerificationNotice';
import FarmMapPicker from '../components/FarmMapPicker';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { CROP_OPTIONS, IRRIGATION_OPTIONS, LANGUAGE_OPTIONS } from '../data/mockData';
import { useFarms } from '../hooks/useFarms';

const INITIAL_FORM = {
  name: '',
  phone: '',
  email: '',
  lat: '',
  lon: '',
  crop: 'grape',
  stage: 'flowering',
  irrigation: 'drip',
  language: 'mr',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FIELD_ORDER = ['name', 'phone', 'email', 'lat', 'lon'];

function hasValidCoord(value) {
  return value !== '' && value !== null && value !== undefined && Number.isFinite(Number(value));
}

function formatCoord(value) {
  return Number(value).toFixed(5);
}

const CROP_IMAGES = {
  grape: '/images/crops/grapes.jpg',
  onion: '/images/crops/onion.jpg',
  tomato: '/images/crops/tomato.jpg',
};

export default function RegisterFarmPage() {
  const navigate = useNavigate();
  const { addFarm } = useFarms();
  const { user } = useAuth();
  const { t } = useLanguage();
  const formRef = useRef(null);
  const locationSectionRef = useRef(null);
  const submittingRef = useRef(false);

  const [form, setForm] = useState(() => ({
    ...INITIAL_FORM,
    email: user?.email || '',
  }));

  useEffect(() => {
    if (user?.email) {
      setForm((prev) => (prev.email ? prev : { ...prev, email: user.email }));
    }
  }, [user?.email]);
  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState(null);
  const [verificationDismissed, setVerificationDismissed] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const selectedCropObj =
    CROP_OPTIONS.find((c) => c.value === form.crop) || CROP_OPTIONS[0];
  const activeCropPhotoSrc = CROP_IMAGES[form.crop] || CROP_IMAGES.grape;

  const hasStep1 =
    form.name.trim().length >= 2 &&
    form.phone.replace(/\D/g, '').length >= 10 &&
    EMAIL_RE.test(form.email.trim());
  const hasStep2 = hasValidCoord(form.lat) && hasValidCoord(form.lon);

  const validateValues = (values) => {
    const nextErrors = {};
    if (!values.name.trim() || values.name.trim().length < 2) {
      nextErrors.name = 'register.errName';
    }
    const digits = values.phone.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 13) {
      nextErrors.phone = 'register.errPhone';
    }
    const trimmedEmail = String(values.email || '').trim();
    if (!trimmedEmail) {
      nextErrors.email = 'register.errEmailRequired';
    } else if (!EMAIL_RE.test(trimmedEmail)) {
      nextErrors.email = 'register.errEmail';
    }
    if (!hasValidCoord(values.lat) || !hasValidCoord(values.lon)) {
      nextErrors.lat = 'register.errLocationRequired';
      nextErrors.lon = 'register.errLocationRequired';
    } else {
      const latNum = Number(values.lat);
      if (latNum < -90 || latNum > 90) {
        nextErrors.lat = 'register.errLat';
      }
      const lonNum = Number(values.lon);
      if (lonNum < -180 || lonNum > 180) {
        nextErrors.lon = 'register.errLon';
      }
    }
    return nextErrors;
  };

  const handleFieldChange = (field, value) => {
    const next = { ...form, [field]: value };
    if (field === 'crop') {
      const cropMeta = CROP_OPTIONS.find((c) => c.value === value);
      if (cropMeta && !cropMeta.stages.some((s) => s.value === next.stage)) {
        next.stage = cropMeta.stages[0].value;
      }
    }
    setForm(next);

    if (errors[field]) {
      const rechecked = validateValues(next);
      setErrors((prev) => {
        const copy = { ...prev };
        if (!rechecked[field]) {
          delete copy[field];
        } else {
          copy[field] = rechecked[field];
        }
        return copy;
      });
    }
  };

  const handleBlur = (field) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const nextErrors = validateValues(form);
    setErrors((prev) => ({
      ...prev,
      [field]: nextErrors[field],
    }));
  };

  const handleMapSelect = (lat, lon) => {
    setForm((prev) => ({ ...prev, lat: formatCoord(lat), lon: formatCoord(lon) }));
    setTouched((prev) => ({ ...prev, lat: true, lon: true }));
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.lat;
      delete copy.lon;
      return copy;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submittingRef.current) return;
    setSubmitError('');

    const validationErrors = validateValues(form);
    setErrors(validationErrors);
    setTouched({ name: true, phone: true, email: true, lat: true, lon: true });

    const firstInvalidKey = FIELD_ORDER.find((key) => Boolean(validationErrors[key]));
    if (firstInvalidKey) {
      const firstInvalid = formRef.current?.querySelector(`[name="${firstInvalidKey}"]`);
      if (firstInvalidKey === 'lat' || firstInvalidKey === 'lon') {
        locationSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        firstInvalid?.focus({ preventScroll: true });
      } else {
        firstInvalid?.focus();
      }
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setVerificationDismissed(false);
    try {
      const result = await addFarm({
        ...form,
        email: form.email.trim(),
        lat: Number(formatCoord(form.lat)),
        lon: Number(formatCoord(form.lon)),
      });
      setSubmitResult(result);
    } catch (err) {
      setSubmitError(err?.translationKey || 'register.saveError');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const showLocationError = Boolean((touched.lat || touched.lon) && (errors.lat || errors.lon));
  const locationErrorKey = errors.lat || errors.lon;

  const handleAddAnother = () => {
    setSubmitResult(null);
    setVerificationDismissed(false);
    setForm({ ...INITIAL_FORM, email: user?.email || '' });
    setTouched({});
    setErrors({});
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 text-agri-900 sm:px-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-cream-300/80 pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-sage-100 px-3 py-1 text-xs font-bold uppercase tracking-[0.1em] text-[#4A6B1F]">
            <Sprout className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('register.eyebrow')}</span>
          </p>
          <h1 className="mt-2.5 text-3xl font-extrabold leading-tight tracking-tight text-agri-900 sm:text-4xl">
            {t('register.title')}
          </h1>
          <p className="mt-1.5 text-[14.5px] text-agri-800/80">{t('register.subtitle')}</p>
        </div>

        {/* Dynamic Step Progress */}
        <ol className="flex flex-wrap items-center gap-2 text-[12px] font-semibold">
          <li
            className={`rounded-full px-3.5 py-1.5 transition-colors ${
              hasStep1
                ? 'border border-sage-300 bg-sage-100 text-agri-900'
                : 'border border-cream-300 bg-white text-agri-800'
            }`}
          >
            {t('register.step1')}
          </li>
          <li
            className={`rounded-full px-3.5 py-1.5 transition-colors ${
              hasStep2
                ? 'border border-sage-300 bg-sage-100 text-agri-900'
                : 'border border-cream-300 bg-white text-agri-800'
            }`}
          >
            {t('register.step2')}
          </li>
          <li className="rounded-full border border-sage-300 bg-sage-50 px-3.5 py-1.5 text-agri-900">
            {t('register.step3')}
          </li>
        </ol>
      </div>

      {submitResult && (
        <div
          role="status"
          className="rounded-2xl border border-sage-300 bg-white p-5 shadow-card"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#4A6B1F]" aria-hidden="true" />
              <div>
                <p className="text-[16px] font-bold text-agri-900">
                  {t('register.savedTitle', { name: submitResult.farm.name })}
                </p>
                <p className="text-[13px] text-agri-800/80">
                  {t('register.savedDesc', { phone: submitResult.farm.phone })}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleAddAnother}
                className="fg-btn rounded-full border border-cream-300 bg-cream-50 px-4 py-2 font-semibold text-agri-900 hover:bg-sage-50"
              >
                {t('register.addAnother')}
              </button>
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="fg-btn rounded-full bg-[#4A6B1F] px-5 py-2 font-semibold text-white shadow-sm hover:bg-[#3C5818]"
              >
                {t('register.openDashboard')}
              </button>
            </div>
          </div>
        </div>
      )}

      {submitResult && !verificationDismissed && (
        <EmailVerificationNotice
          status={submitResult.emailVerification}
          onDismiss={() => setVerificationDismissed(true)}
        />
      )}

      {submitError && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-4 text-[13px] font-medium text-red-800"
        >
          {t(submitError)}
        </div>
      )}

      <div className="grid items-start gap-7 lg:grid-cols-12">
        {/* Form Column */}
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          noValidate
          className="space-y-4 rounded-2xl border border-cream-300/80 bg-white p-6 shadow-card lg:col-span-6"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="farm-name" className="block text-[13.5px] font-semibold text-agri-900">
                {t('register.farmName')} <span aria-hidden="true" className="text-[#4A6B1F]">*</span>
              </label>
              <input
                id="farm-name"
                name="name"
                type="text"
                required
                autoComplete="organization"
                enterKeyHint="next"
                value={form.name}
                onChange={(e) => handleFieldChange('name', e.target.value)}
                onBlur={() => handleBlur('name')}
                aria-invalid={Boolean(touched.name && errors.name)}
                aria-describedby={touched.name && errors.name ? 'farm-name-error' : undefined}
                placeholder={t('register.farmNamePlaceholder')}
                className="fg-input w-full rounded-xl border border-cream-300 bg-cream-50 px-3.5 py-2 text-agri-900 focus:bg-white"
              />
              {touched.name && errors.name && (
                <p id="farm-name-error" role="alert" className="text-[12px] font-medium text-red-700">
                  {t(errors.name)}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label
                htmlFor="farmer-phone"
                className="block text-[13.5px] font-semibold text-agri-900"
              >
                {t('register.mobileNumber')} <span aria-hidden="true" className="text-[#4A6B1F]">*</span>
              </label>
              <input
                id="farmer-phone"
                name="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                enterKeyHint="next"
                required
                value={form.phone}
                onChange={(e) => handleFieldChange('phone', e.target.value)}
                onBlur={() => handleBlur('phone')}
                aria-invalid={Boolean(touched.phone && errors.phone)}
                aria-describedby={
                  touched.phone && errors.phone ? 'phone-hint phone-error' : 'phone-hint'
                }
                placeholder={t('register.mobilePlaceholder')}
                className="fg-input w-full rounded-xl border border-cream-300 bg-cream-50 px-3.5 py-2 text-agri-900 focus:bg-white"
              />
              <p id="phone-hint" className="text-[11.5px] text-agri-800/70">
                {t('register.phoneHint')}
              </p>
              {touched.phone && errors.phone && (
                <p id="phone-error" role="alert" className="text-[12px] font-medium text-red-700">
                  {t(errors.phone)}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="alert-email" className="block text-[13.5px] font-semibold text-agri-900">
              {t('register.alertEmail')} <span aria-hidden="true" className="text-[#4A6B1F]">*</span>
            </label>
            <input
              id="alert-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              spellCheck={false}
              required
              enterKeyHint="next"
              value={form.email}
              onChange={(e) => handleFieldChange('email', e.target.value)}
              onBlur={() => handleBlur('email')}
              aria-invalid={Boolean(touched.email && errors.email)}
              aria-describedby={
                touched.email && errors.email ? 'email-hint email-error' : 'email-hint'
              }
              placeholder={t('register.alertEmailPlaceholder')}
              className={`fg-input w-full rounded-xl border bg-cream-50 px-3.5 py-2 text-agri-900 focus:bg-white ${
                touched.email && errors.email ? 'border-red-400' : 'border-cream-300'
              }`}
            />
            <p id="email-hint" className="text-[11.5px] leading-relaxed text-agri-800/75">
              {t('register.alertEmailHint')}
            </p>
            {touched.email && errors.email && (
              <p id="email-error" role="alert" className="text-[12px] font-medium text-red-700">
                {t(errors.email)}
              </p>
            )}
          </div>

          <div className="space-y-2.5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="farm-lat" className="block text-[13.5px] font-semibold text-agri-900">
                  {t('register.lat')} <span aria-hidden="true" className="text-[#4A6B1F]">*</span>
                </label>
                <input
                  id="farm-lat"
                  name="lat"
                  type="text"
                  inputMode="decimal"
                  readOnly
                  required
                  value={form.lat}
                  placeholder="—"
                  aria-invalid={showLocationError}
                  aria-describedby={
                    showLocationError ? 'location-auto-hint location-error' : 'location-auto-hint'
                  }
                  className={`fg-input w-full cursor-default rounded-xl border bg-sage-50/70 px-3.5 py-2 text-agri-800 placeholder:text-agri-800/40 ${
                    showLocationError ? 'border-red-400' : 'border-cream-300'
                  }`}
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="farm-lon" className="block text-[13.5px] font-semibold text-agri-900">
                  {t('register.lon')} <span aria-hidden="true" className="text-[#4A6B1F]">*</span>
                </label>
                <input
                  id="farm-lon"
                  name="lon"
                  type="text"
                  inputMode="decimal"
                  readOnly
                  required
                  value={form.lon}
                  placeholder="—"
                  aria-invalid={showLocationError}
                  aria-describedby={
                    showLocationError ? 'location-auto-hint location-error' : 'location-auto-hint'
                  }
                  className={`fg-input w-full cursor-default rounded-xl border bg-sage-50/70 px-3.5 py-2 text-agri-800 placeholder:text-agri-800/40 ${
                    showLocationError ? 'border-red-400' : 'border-cream-300'
                  }`}
                />
              </div>
            </div>

            <div
              id="location-auto-hint"
              className="flex items-start gap-2 rounded-xl border border-sage-200 bg-sage-50 px-3.5 py-2.5 text-[12px] leading-snug text-agri-900"
            >
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#4A6B1F]" aria-hidden="true" />
              <span>{t('register.locationAutoHint')}</span>
            </div>

            {showLocationError && locationErrorKey && (
              <p id="location-error" role="alert" className="text-[12px] font-medium text-red-700">
                {t(locationErrorKey)}
              </p>
            )}
          </div>

          <fieldset className="space-y-2">
            <legend className="text-[13.5px] font-semibold text-agri-900">
              {t('register.cropType')} <span aria-hidden="true" className="text-[#4A6B1F]">*</span>
            </legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {CROP_OPTIONS.map((crop) => {
                const checked = form.crop === crop.value;
                return (
                  <label
                    key={crop.value}
                    htmlFor={`crop-${crop.value}`}
                    className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-[13px] font-semibold transition-colors ${
                      checked
                        ? 'border-[#4A6B1F] bg-sage-100 text-agri-900'
                        : 'border-cream-300 bg-white text-agri-800/85 hover:border-sage-300 hover:bg-sage-50'
                    }`}
                  >
                    <input
                      id={`crop-${crop.value}`}
                      type="radio"
                      name="crop"
                      value={crop.value}
                      checked={checked}
                      onChange={(e) => handleFieldChange('crop', e.target.value)}
                      className="h-4 w-4 accent-[#4A6B1F]"
                    />
                    <span>{t(`crops.${crop.value}.name`)}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="crop-stage" className="block text-[13.5px] font-semibold text-agri-900">
                {t('register.cropStage')} <span aria-hidden="true" className="text-[#4A6B1F]">*</span>
              </label>
              <select
                id="crop-stage"
                name="stage"
                required
                value={form.stage}
                onChange={(e) => handleFieldChange('stage', e.target.value)}
                className="fg-input w-full rounded-xl border border-cream-300 bg-cream-50 px-3.5 py-2 text-agri-900 focus:bg-white"
              >
                {selectedCropObj.stages.map((st) => (
                  <option key={st.value} value={st.value}>
                    {t(`crops.${form.crop}.stages.${st.value}`)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="irrigation-method"
                className="block text-[13.5px] font-semibold text-agri-900"
              >
                {t('register.irrigationMethod')} <span aria-hidden="true" className="text-[#4A6B1F]">*</span>
              </label>
              <select
                id="irrigation-method"
                name="irrigation"
                required
                value={form.irrigation}
                onChange={(e) => handleFieldChange('irrigation', e.target.value)}
                className="fg-input w-full rounded-xl border border-cream-300 bg-cream-50 px-3.5 py-2 text-agri-900 focus:bg-white"
              >
                {IRRIGATION_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {t(`irrigation.${item.value}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-[13.5px] font-semibold text-agri-900">
              {t('register.preferredLanguage')} <span aria-hidden="true" className="text-[#4A6B1F]">*</span>
            </legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {LANGUAGE_OPTIONS.map((langOpt) => {
                const checked = form.language === langOpt.value;
                return (
                  <label
                    key={langOpt.value}
                    htmlFor={`lang-${langOpt.value}`}
                    className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-[13px] font-semibold transition-colors ${
                      checked
                        ? 'border-[#4A6B1F] bg-sage-100 text-agri-900'
                        : 'border-cream-300 bg-white text-agri-800/85 hover:border-sage-300 hover:bg-sage-50'
                    }`}
                  >
                    <input
                      id={`lang-${langOpt.value}`}
                      type="radio"
                      name="language"
                      value={langOpt.value}
                      checked={checked}
                      onChange={(e) => handleFieldChange('language', e.target.value)}
                      className="h-4 w-4 accent-[#4A6B1F]"
                    />
                    <span>{t(`languages.${langOpt.value}`)}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="fg-btn flex-1 rounded-full bg-[#4A6B1F] px-6 py-2.5 font-semibold text-white shadow-sm transition-colors hover:bg-[#3C5818] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? t('register.savingFarm') : t('register.saveFarm')}
            </button>
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="fg-btn rounded-full border border-cream-300 bg-cream-50 px-5 py-2.5 font-semibold text-agri-900 transition-colors hover:bg-sage-50"
            >
              {t('register.cancel')}
            </button>
          </div>
        </form>

        {/* Right Column: Crop Photo Preview + Interactive Map */}
        <div className="space-y-5 lg:col-span-6">
          <div className="relative overflow-hidden rounded-2xl border border-cream-300/80 shadow-card">
            <img
              src={activeCropPhotoSrc}
              alt={t(`crops.${form.crop}.imgAlt`)}
              className="h-44 w-full object-cover transition-all duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1D2C12]/80 via-transparent to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-white">
              <span className="text-[13px] font-semibold">{t(`crops.${form.crop}.selected`)}</span>
              <span className="rounded-full bg-sage-100 px-3 py-0.5 text-[11.5px] font-bold text-agri-900">
                {t(`crops.${form.crop}.stages.${form.stage}`)}
              </span>
            </div>
          </div>

          <section
            ref={locationSectionRef}
            aria-labelledby="map-picker-heading"
            className="space-y-3 rounded-2xl border border-cream-300/80 bg-white p-5 shadow-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="map-picker-heading"
                className="flex items-center gap-1.5 text-lg font-bold text-agri-900"
              >
                <MapPin className="h-4 w-4 text-[#4A6B1F]" aria-hidden="true" />
                <span>{t('register.farmLocation')}</span>
              </h2>
              <span
                className={`rounded-full px-3 py-1 text-[12px] font-semibold ${
                  hasStep2
                    ? 'bg-sage-100 text-agri-900'
                    : 'border border-cream-300 bg-cream-50 text-agri-800/75'
                }`}
              >
                {hasStep2
                  ? `${Number(form.lat).toFixed(5)}, ${Number(form.lon).toFixed(5)}`
                  : t('map.noPinSelected')}
              </span>
            </div>
            <FarmMapPicker lat={form.lat} lon={form.lon} onChange={handleMapSelect} />
          </section>
        </div>
      </div>
    </div>
  );
}
