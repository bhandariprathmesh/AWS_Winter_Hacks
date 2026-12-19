import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Mail, ShieldCheck, Sprout } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_RE = /^(?=.*[a-z])(?=.*\d).{8,}$/;

export default function LoginPage() {
  const {
    authConfigured,
    authLoading,
    isAuthenticated,
    signIn,
    signUp,
    confirmSignUp,
    resendCode,
    forgotPassword,
    confirmForgotPassword,
  } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const fromPath = location.state?.from || '/dashboard';

  const [mode, setMode] = useState('signin'); // 'signin' | 'signup' | 'confirm' | 'forgot' | 'reset'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState('');
  const [touched, setTouched] = useState({
    email: false,
    password: false,
    code: false,
    newPassword: false,
    confirmPassword: false,
  });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (location.state?.signedOut) {
      setStatusMsg(t('auth.signedOutSuccess'));
      setErrorMsg('');
      navigate(location.pathname, { replace: true, state: null });
    } else if (location.state?.sessionExpired) {
      setErrorMsg(t('errors.sessionExpired'));
      setStatusMsg('');
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate, t]);

  useEffect(() => {
    if (authConfigured && !authLoading && isAuthenticated) {
      navigate(fromPath, { replace: true });
    }
  }, [authConfigured, authLoading, isAuthenticated, fromPath, navigate]);

  const switchMode = (nextMode, { preserveNotice = false } = {}) => {
    setMode(nextMode);
    setSubmitted(false);
    setTouched({
      email: false,
      password: false,
      code: false,
      newPassword: false,
      confirmPassword: false,
    });
    setErrorMsg('');
    if (!preserveNotice) {
      setStatusMsg('');
    }
  };

  const getFieldErrors = () => {
    const errors = {};
    const trimmedEmail = email.trim();
    if (!EMAIL_RE.test(trimmedEmail)) {
      errors.email = t('auth.validation.emailRequired');
    }

    if (mode === 'signin') {
      if (!password) {
        errors.password = t('auth.validation.passwordRequired');
      }
    } else if (mode === 'signup') {
      if (!PASSWORD_RE.test(password)) {
        errors.password = t('auth.validation.passwordRules');
      }
    } else if (mode === 'confirm') {
      if (!code.trim()) {
        errors.code = t('auth.validation.codeRequired');
      }
    } else if (mode === 'reset') {
      if (!code.trim()) {
        errors.code = t('auth.validation.codeRequired');
      }
      if (!PASSWORD_RE.test(newPassword)) {
        errors.newPassword = t('auth.validation.passwordRules');
      }
      if (!confirmPassword) {
        errors.confirmPassword = t('auth.validation.confirmPasswordRequired');
      } else if (confirmPassword !== newPassword) {
        errors.confirmPassword = t('auth.validation.passwordsDoNotMatch');
      }
    }

    return errors;
  };

  const fieldErrors = getFieldErrors();
  const showEmailError = (touched.email || submitted) && fieldErrors.email;
  const showPasswordError = (touched.password || submitted) && fieldErrors.password;
  const showCodeError = (touched.code || submitted) && fieldErrors.code;
  const showNewPasswordError = (touched.newPassword || submitted) && fieldErrors.newPassword;
  const showConfirmPasswordError =
    (touched.confirmPassword || submitted) && fieldErrors.confirmPassword;

  const isMissingRequiredFields =
    !email.trim() ||
    (mode === 'confirm'
      ? !code.trim()
      : mode === 'forgot'
        ? false
        : mode === 'reset'
          ? !code.trim() || !newPassword || !confirmPassword
          : !password);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    setErrorMsg('');
    setStatusMsg('');

    if (Object.keys(fieldErrors).length > 0) {
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    setSubmitting(true);

    try {
      if (mode === 'signin') {
        await signIn(cleanEmail, password);
        navigate(fromPath, { replace: true });
      } else if (mode === 'signup') {
        const result = await signUp(cleanEmail, password);
        if (result?.isSignUpComplete) {
          setStatusMsg(t('auth.accountConfirmed'));
          switchMode('signin', { preserveNotice: true });
        } else {
          setEmail(cleanEmail);
          setStatusMsg(t('auth.codeSent', { email: cleanEmail }));
          switchMode('confirm', { preserveNotice: true });
        }
      } else if (mode === 'confirm') {
        await confirmSignUp(cleanEmail, code);
        setPassword('');
        setCode('');
        setStatusMsg(t('auth.accountConfirmed'));
        switchMode('signin', { preserveNotice: true });
      } else if (mode === 'forgot') {
        const result = await forgotPassword(cleanEmail);
        setEmail(cleanEmail);
        if (result?.isPasswordReset) {
          setStatusMsg(t('auth.resetSuccess'));
          switchMode('signin', { preserveNotice: true });
        } else {
          const destination = result?.nextStep?.codeDeliveryDetails?.destination || cleanEmail;
          setCode('');
          setNewPassword('');
          setConfirmPassword('');
          setStatusMsg(t('auth.resetCodeSent', { destination }));
          switchMode('reset', { preserveNotice: true });
        }
      } else if (mode === 'reset') {
        await confirmForgotPassword(cleanEmail, code, newPassword);
        setPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setCode('');
        setStatusMsg(t('auth.resetSuccess'));
        switchMode('signin', { preserveNotice: true });
      }
    } catch (err) {
      if (err?.needsConfirmation || err?.code === 'UserNotConfirmedException') {
        setEmail(cleanEmail);
        setStatusMsg(t('auth.errors.userNotConfirmed'));
        switchMode('confirm', { preserveNotice: true });
      } else {
        const key = err?.translationKey || 'auth.errors.generic';
        setErrorMsg(t(key));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendCode = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setTouched((prev) => ({ ...prev, email: true }));
      setErrorMsg(t('auth.validation.emailRequired'));
      return;
    }

    setResending(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      if (mode === 'reset') {
        const result = await forgotPassword(cleanEmail);
        const destination = result?.nextStep?.codeDeliveryDetails?.destination || cleanEmail;
        setStatusMsg(t('auth.resetCodeSent', { destination }));
      } else {
        await resendCode(cleanEmail);
        setStatusMsg(t('auth.codeSent', { email: cleanEmail }));
      }
    } catch (err) {
      setErrorMsg(t(err?.translationKey || 'auth.errors.generic'));
    } finally {
      setResending(false);
    }
  };

  const heading =
    mode === 'signup'
      ? t('auth.signUpTitle')
      : mode === 'confirm'
        ? t('auth.confirmTitle')
        : mode === 'forgot'
          ? t('auth.forgotTitle')
          : mode === 'reset'
            ? t('auth.resetTitle')
            : t('auth.signInTitle');

  const subtitle =
    mode === 'signup'
      ? t('auth.signUpSubtitle')
      : mode === 'confirm'
        ? t('auth.confirmSubtitle', { email: email.trim() || 'your email' })
        : mode === 'forgot'
          ? t('auth.forgotSubtitle')
          : mode === 'reset'
            ? t('auth.resetSubtitle', { email: email.trim() || 'your email' })
            : t('auth.signInSubtitle');

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-md rounded-2xl border border-cream-300/80 bg-white p-6 shadow-card sm:p-8">
        <div className="mb-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-sage-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-agri-800">
            <Sprout className="h-3.5 w-3.5 text-[#4A6B1F]" aria-hidden="true" />
            <span>{t('auth.eyebrow')}</span>
          </div>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-agri-900">{heading}</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-agri-800/80">{subtitle}</p>
        </div>

        {/* Mode Tabs */}
        <div
          role="tablist"
          aria-label={t('auth.eyebrow')}
          className="mb-6 grid grid-cols-3 gap-1 rounded-2xl border border-cream-300/70 bg-cream-100 p-1 text-xs font-semibold"
        >
          {[
            { id: 'signin', label: t('auth.tabs.signIn') },
            { id: 'signup', label: t('auth.tabs.signUp') },
            { id: 'confirm', label: t('auth.tabs.confirm') },
          ].map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchMode(tab.id)}
                className={`rounded-xl px-2 py-2 transition ${
                  active
                    ? 'bg-white font-bold text-[#4A6B1F] shadow-sm'
                    : 'text-agri-800/75 hover:text-agri-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {statusMsg && (
          <div
            role="status"
            className="mb-4 flex items-start gap-2.5 rounded-2xl border border-sage-300 bg-sage-100 px-3.5 py-3 text-xs font-medium text-agri-900"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4A6B1F]" aria-hidden="true" />
            <span>{statusMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Email */}
          <div>
            <label
              htmlFor="auth-email"
              className="mb-1.5 block text-xs font-semibold text-agri-900"
            >
              {t('auth.emailLabel')}
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-agri-800/60"
                aria-hidden="true"
              />
              <input
                id="auth-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="username"
                spellCheck={false}
                autoCapitalize="none"
                required
                enterKeyHint="next"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
                placeholder={t('auth.emailPlaceholder')}
                aria-invalid={Boolean(showEmailError)}
                className={`fg-input w-full rounded-xl border bg-cream-50 py-2.5 pl-10 pr-3.5 text-sm text-agri-900 placeholder:text-agri-800/45 focus:bg-white ${
                  showEmailError ? 'border-red-400' : 'border-cream-300'
                }`}
              />
            </div>
            {showEmailError && (
              <p role="alert" className="mt-1 text-xs font-medium text-red-700">{fieldErrors.email}</p>
            )}
          </div>

          {/* Password for Sign In / Sign Up */}
          {(mode === 'signin' || mode === 'signup') && (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-agri-900"
                >
                  {t('auth.passwordLabel')}
                </label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs font-semibold text-[#4A6B1F] underline-offset-2 hover:underline"
                  >
                    {t('auth.forgotPasswordLink')}
                  </button>
                )}
              </div>
              {mode === 'signup' && (
                <p id="password-rules" className="mb-2 text-xs text-agri-800/75">
                  {t('auth.passwordRules')}
                </p>
              )}
              <div className="relative">
                <KeyRound
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-agri-800/60"
                  aria-hidden="true"
                />
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                  minLength={mode === 'signup' ? 8 : undefined}
                  pattern={mode === 'signup' ? '(?=.*\\d)(?=.*[a-z]).{8,}' : undefined}
                  enterKeyHint="done"
                  aria-describedby={mode === 'signup' ? 'password-rules' : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
                  placeholder={t('auth.passwordPlaceholder')}
                  aria-invalid={Boolean(showPasswordError)}
                  className={`fg-input w-full rounded-xl border bg-cream-50 py-2.5 pl-10 pr-20 text-sm text-agri-900 placeholder:text-agri-800/45 focus:bg-white ${
                    showPasswordError ? 'border-red-400' : 'border-cream-300'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-pressed={showPassword}
                  className="absolute right-2.5 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-xl px-2 py-1 text-xs font-semibold text-[#4A6B1F] hover:bg-sage-100"
                >
                  {showPassword ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('auth.hidePassword')}</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('auth.showPassword')}</span>
                    </>
                  )}
                </button>
              </div>
              {showPasswordError && (
                <p role="alert" className="mt-1 text-xs font-medium text-red-700">{fieldErrors.password}</p>
              )}
            </div>
          )}

          {/* Verification Code for Confirm / Reset Password */}
          {(mode === 'confirm' || mode === 'reset') && (
            <div>
              <label
                htmlFor="auth-code"
                className="mb-1.5 block text-xs font-semibold text-agri-900"
              >
                {t('auth.codeLabel')}
              </label>
              <div className="relative">
                <ShieldCheck
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-agri-800/60"
                  aria-hidden="true"
                />
                <input
                  id="auth-code"
                  name="code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  enterKeyHint={mode === 'reset' ? 'next' : 'done'}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  onBlur={() => setTouched((prev) => ({ ...prev, code: true }))}
                  placeholder={t('auth.codePlaceholder')}
                  aria-invalid={Boolean(showCodeError)}
                  className={`fg-input w-full rounded-xl border bg-cream-50 py-2.5 pl-10 pr-3.5 text-sm tracking-widest text-agri-900 placeholder:tracking-normal placeholder:text-agri-800/45 focus:bg-white ${
                    showCodeError ? 'border-red-400' : 'border-cream-300'
                  }`}
                />
              </div>
              {showCodeError && (
                <p role="alert" className="mt-1 text-xs font-medium text-red-700">{fieldErrors.code}</p>
              )}
              <div className="mt-2 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={resending}
                  className="font-semibold text-[#4A6B1F] underline-offset-2 hover:underline disabled:opacity-60"
                >
                  {resending ? t('auth.resendingCode') : t('auth.resendCode')}
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="font-medium text-agri-800/75 hover:text-agri-900"
                >
                  {t('auth.backToSignIn')}
                </button>
              </div>
            </div>
          )}

          {/* New Password & Confirm Password for Reset */}
          {mode === 'reset' && (
            <>
              <div>
                <label
                  htmlFor="auth-new-password"
                  className="mb-1.5 block text-xs font-semibold text-agri-900"
                >
                  {t('auth.newPasswordLabel')}
                </label>
                <p id="reset-password-rules" className="mb-2 text-xs text-agri-800/75">
                  {t('auth.passwordRules')}
                </p>
                <div className="relative">
                  <KeyRound
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-agri-800/60"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-new-password"
                    name="newPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    pattern="(?=.*\\d)(?=.*[a-z]).{8,}"
                    enterKeyHint="next"
                    aria-describedby="reset-password-rules"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    onBlur={() => setTouched((prev) => ({ ...prev, newPassword: true }))}
                    placeholder={t('auth.newPasswordPlaceholder')}
                    aria-invalid={Boolean(showNewPasswordError)}
                    className={`fg-input w-full rounded-xl border bg-cream-50 py-2.5 pl-10 pr-20 text-sm text-agri-900 placeholder:text-agri-800/45 focus:bg-white ${
                      showNewPasswordError ? 'border-red-400' : 'border-cream-300'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-pressed={showPassword}
                    className="absolute right-2.5 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-xl px-2 py-1 text-xs font-semibold text-[#4A6B1F] hover:bg-sage-100"
                  >
                    {showPassword ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t('auth.hidePassword')}</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t('auth.showPassword')}</span>
                      </>
                    )}
                  </button>
                </div>
                {showNewPasswordError && (
                  <p role="alert" className="mt-1 text-xs font-medium text-red-700">{fieldErrors.newPassword}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="mb-1.5 block text-xs font-semibold text-agri-900"
                >
                  {t('auth.confirmPasswordLabel')}
                </label>
                <div className="relative">
                  <KeyRound
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-agri-800/60"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-confirm-password"
                    name="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    enterKeyHint="done"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    onBlur={() => setTouched((prev) => ({ ...prev, confirmPassword: true }))}
                    placeholder={t('auth.confirmPasswordPlaceholder')}
                    aria-invalid={Boolean(showConfirmPasswordError)}
                    className={`fg-input w-full rounded-xl border bg-cream-50 py-2.5 pl-10 pr-3.5 text-sm text-agri-900 placeholder:text-agri-800/45 focus:bg-white ${
                      showConfirmPasswordError ? 'border-red-400' : 'border-cream-300'
                    }`}
                  />
                </div>
                {showConfirmPasswordError && (
                  <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                    {fieldErrors.confirmPassword}
                  </p>
                )}
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={submitting || isMissingRequiredFields}
            className="mt-2 flex w-full items-center justify-center rounded-full bg-[#4A6B1F] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#3C5818] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting
              ? mode === 'signup'
                ? t('auth.creatingAccount')
                : mode === 'confirm'
                  ? t('auth.confirming')
                  : mode === 'forgot'
                    ? t('auth.sendingResetCode')
                    : mode === 'reset'
                      ? t('auth.resettingPassword')
                      : t('auth.signingIn')
              : mode === 'signup'
                ? t('auth.createAccountButton')
                : mode === 'confirm'
                  ? t('auth.confirmButton')
                  : mode === 'forgot'
                    ? t('auth.sendResetCodeButton')
                    : mode === 'reset'
                      ? t('auth.resetPasswordButton')
                      : t('auth.signInButton')}
          </button>
        </form>

        {mode === 'forgot' && (
          <div className="mt-4 flex flex-col items-center gap-2 text-xs text-agri-800/75">
            <button
              type="button"
              onClick={() => switchMode('reset')}
              className="font-semibold text-[#4A6B1F] hover:underline"
            >
              {t('auth.alreadyHaveResetCode')}
            </button>
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className="font-medium text-agri-800/75 hover:text-agri-900"
            >
              {t('auth.backToSignIn')}
            </button>
          </div>
        )}

        {mode === 'signup' && (
          <p className="mt-4 text-center text-xs text-agri-800/75">
            <button
              type="button"
              onClick={() => switchMode('confirm')}
              className="font-semibold text-[#4A6B1F] hover:underline"
            >
              {t('auth.alreadyHaveCode')}
            </button>
          </p>
        )}

        {mode === 'signin' && (
          <p className="mt-4 text-center text-xs text-agri-800/75">
            <button
              type="button"
              onClick={() => switchMode('confirm')}
              className="font-semibold text-[#4A6B1F] hover:underline"
            >
              {t('auth.alreadyHaveCode')}
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
