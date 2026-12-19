import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Clock,
  Droplets,
  MapPin,
  Mountain,
  Plus,
  RefreshCw,
  Settings,
  Sprout,
  Thermometer,
} from 'lucide-react';
import cropGrapes from '../assets/crop-grapes.jpg';
import HourlyForecastChart from '../components/HourlyForecastChart';
import Reveal from '../components/Reveal';
import RiskBadge, { getRiskStyle } from '../components/RiskBadge';
import RiskExplanationSection from '../components/RiskExplanationSection';
import UniqueFeaturesPanel from '../components/UniqueFeaturesPanel';
import { useLanguage } from '../context/LanguageContext';
import { useFarms } from '../hooks/useFarms';

function getGreetingKey() {
  const hr = new Date().getHours();
  if (hr < 12) return 'dashboard.greetingMorning';
  if (hr < 17) return 'dashboard.greetingAfternoon';
  return 'dashboard.greetingEvening';
}

export default function DashboardPage() {
  const {
    farms,
    selectedFarmId,
    selectedFarm,
    setSelectedFarmId,
    riskData,
    dataSource,
    loadingFarms,
    loadingRisk,
    simulating,
    error,
    checkedActions,
    loadFarms,
    refreshRisk,
    triggerSimulation,
  } = useFarms();
  const { t, formatDateTime } = useLanguage();

  const formatShortPeriod = (fromIso, toIso) => {
    if (!fromIso || !toIso) return t('dashboard.noRiskWindow');
    const opts = { hour: '2-digit', minute: '2-digit', hour12: true };
    return `${formatDateTime(fromIso, opts)} – ${formatDateTime(toIso, opts)}`;
  };

  const isInitialLoading = loadingFarms || (loadingRisk && !riskData);
  const adviceList = riskData?.advice || [];
  const completedActions = adviceList.filter((_, idx) => checkedActions[idx]).length;
  const readinessPct =
    adviceList.length > 0 ? Math.round((completedActions / adviceList.length) * 100) : 100;

  const hourly = riskData?.hourly || [];
  const currentTemp = hourly[0]?.temp ?? hourly[0]?.temperature ?? riskData?.minTemp ?? null;
  const currentHumidity = hourly[0]?.humidity ?? null;
  const currentDewPoint = hourly[0]?.dewPoint ?? hourly[0]?.dew_point ?? null;
  const valleyPenalty =
    typeof riskData?.valleyPenalty === 'number' ? riskData.valleyPenalty : null;
  const riskStyle = getRiskStyle(riskData?.risk);
  const leadReason = riskData?.reasons?.[0] || t('dashboard.leadReasonFallback');

  const activeCrop = riskData?.crop || selectedFarm?.crop || 'grape';
  const activeStage = riskData?.stage || selectedFarm?.stage || '';

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 text-agri-900 sm:px-6">
      {/* Top Section */}
      <section className="flex flex-col justify-between gap-5 border-b border-cream-300/80 pb-6 lg:flex-row lg:items-end">
        <div className="space-y-2">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-sage-100 px-3 py-1 text-xs font-bold uppercase tracking-[0.1em] text-[#4A6B1F]">
            <span>{t(getGreetingKey())}</span>
          </p>
          {dataSource === 'demo' && (
            <span className="ml-2 inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900">
              {t('dashboard.demoDataBadge')}
            </span>
          )}
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-agri-900 sm:text-4xl">
            {t('dashboard.title')}
          </h1>
          <p className="max-w-xl text-[14.5px] text-agri-800/80">{t('dashboard.subtitle')}</p>

          {selectedFarm && (
            <div className="flex flex-wrap items-center gap-2.5 pt-1 text-[12.5px] text-agri-900">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cream-300 bg-white px-3 py-1 font-semibold shadow-subtle">
                <Sprout className="h-3.5 w-3.5 text-[#4A6B1F]" aria-hidden="true" />
                <span>{selectedFarm.name}</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-sage-100 px-3 py-1 font-semibold text-agri-800">
                {t(`crops.${selectedFarm.crop}.short`)} ·{' '}
                {t(`crops.${selectedFarm.crop}.stages.${selectedFarm.stage}`)}
              </span>
              <span className="inline-flex items-center gap-1 text-agri-800/75">
                <MapPin className="h-3.5 w-3.5 text-[#4A6B1F]" aria-hidden="true" />
                <span>
                  {Number(selectedFarm.lat).toFixed(3)}, {Number(selectedFarm.lon).toFixed(3)}
                </span>
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="min-w-[200px]">
            <label htmlFor="farm-selector" className="sr-only">
              {t('dashboard.selectFarmLabel')}
            </label>
            <select
              id="farm-selector"
              value={selectedFarmId}
              onChange={(e) => setSelectedFarmId(e.target.value)}
              disabled={loadingFarms || farms.length === 0}
              className="fg-input w-full rounded-full border border-cream-300 bg-white px-4 py-2 text-[13px] font-semibold text-agri-900 shadow-sm"
            >
              {farms.map((farm) => (
                <option key={farm.farmId} value={farm.farmId}>
                  {farm.name} ({t(`crops.${farm.crop}.short`)})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => refreshRisk(selectedFarmId)}
            disabled={loadingRisk || !selectedFarmId}
            className="fg-btn inline-flex items-center gap-1.5 rounded-full border border-cream-300 bg-white px-4 py-2 font-semibold text-agri-900 shadow-sm transition-colors hover:bg-sage-50 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[#4A6B1F] ${loadingRisk ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{loadingRisk ? t('dashboard.updating') : t('dashboard.refresh')}</span>
          </button>

          <button
            type="button"
            onClick={triggerSimulation}
            disabled={simulating || !selectedFarmId}
            className="fg-btn inline-flex items-center gap-1.5 rounded-full border border-sage-300 bg-sage-100 px-4 py-2 font-semibold text-agri-900 shadow-sm transition-colors hover:bg-sage-200 disabled:opacity-60"
          >
            <AlertTriangle className="h-3.5 w-3.5 text-[#4A6B1F]" aria-hidden="true" />
            <span>{simulating ? t('dashboard.loading') : t('dashboard.testFrostAlert')}</span>
          </button>

          <Link
            to="/register"
            className="fg-btn inline-flex items-center gap-1.5 rounded-full bg-[#4A6B1F] px-4 py-2 font-semibold text-white shadow-sm transition-colors hover:bg-[#3C5818]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('dashboard.addFarm')}</span>
          </Link>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-[13px] font-medium text-red-800"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => (selectedFarmId ? refreshRisk(selectedFarmId) : loadFarms())}
            className="rounded-full border border-red-300 bg-white px-3.5 py-1 text-[12px] font-semibold text-red-800 hover:bg-red-50"
          >
            {t('dashboard.retry')}
          </button>
        </div>
      )}

      {isInitialLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5" aria-label={t('dashboard.loading')}>
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-2xl border border-cream-300/80 bg-white p-4"
            />
          ))}
        </div>
      ) : farms.length === 0 ? (
        <div className="rounded-2xl border border-cream-300/80 bg-white p-10 text-center shadow-card">
          <h2 className="text-2xl font-bold text-agri-900">{t('dashboard.noFarmsTitle')}</h2>
          <p className="mt-2 text-[14px] text-agri-800/80">{t('dashboard.noFarmsDesc')}</p>
          <Link
            to="/register"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#4A6B1F] px-6 py-2.5 text-[14px] font-semibold text-white shadow-sm hover:bg-[#3C5818]"
          >
            {t('dashboard.protectMyFarm')}
          </Link>
        </div>
      ) : (
        <>
          {riskData?.simulated && (
            <div
              role="status"
              className="flex flex-col justify-between gap-3 rounded-2xl border border-sage-300 bg-sage-100 px-5 py-3.5 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-2.5 text-[13.5px] font-semibold text-agri-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#4A6B1F]" aria-hidden="true" />
                <span>{t('dashboard.simBanner')}</span>
              </div>
              <button
                type="button"
                onClick={() => refreshRisk(selectedFarmId)}
                className="rounded-full border border-sage-300 bg-white px-3.5 py-1 text-[12px] font-semibold text-agri-900 hover:bg-sage-50"
              >
                {t('dashboard.showTonightsForecast')}
              </button>
            </div>
          )}

          {/* Main Prominent Frost-Risk Visualization */}
          <Reveal>
            <section
              aria-label={t('dashboard.statusEyebrow')}
              className="overflow-hidden rounded-2xl bg-gradient-to-br from-agri-900 to-agri-800 text-white shadow-editorial"
            >
              <div className="grid items-stretch lg:grid-cols-12">
                <div className="flex flex-col justify-between space-y-5 p-6 sm:p-8 lg:col-span-8">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className="inline-flex h-12 w-12 items-center justify-center rounded-2xl"
                        style={{ backgroundColor: riskStyle.hex }}
                      >
                        <Thermometer className="h-6 w-6 text-white" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-[11.5px] font-bold uppercase tracking-[0.12em] text-[#B8D98A]">
                          {t('dashboard.statusEyebrow')}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2.5">
                          <RiskBadge level={riskData?.risk || 'LOW'} size="lg" />
                          <span className="text-[13px] text-sage-100">
                            {t(`crops.${activeCrop}.short`)} ·{' '}
                            {activeStage ? t(`crops.${activeCrop}.stages.${activeStage}`) : ''}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-black/25 px-4 py-2.5 text-right">
                      <p className="text-[11px] uppercase tracking-wider text-sage-200/80">
                        {t('dashboard.minForecast')}
                      </p>
                      <p className="text-3xl font-extrabold leading-none text-[#B8D98A]">
                        {riskData?.minTemp != null ? `${riskData.minTemp}°C` : '--'}
                      </p>
                    </div>
                  </div>

                  <p className="max-w-2xl text-[15px] leading-relaxed text-sage-100">
                    {leadReason}
                  </p>

                  <div className="flex flex-wrap items-center gap-4 border-t border-white/15 pt-4 text-[13px]">
                    <span className="inline-flex items-center gap-1.5 text-[#B8D98A]">
                      <Clock className="h-4 w-4" aria-hidden="true" />
                      <strong>{t('dashboard.riskWindow')}</strong>{' '}
                      <span className="text-white">
                        {formatShortPeriod(riskData?.from, riskData?.to)}
                      </span>
                    </span>
                    <span className="text-sage-200/85">
                      {t('dashboard.readiness')}{' '}
                      <strong className="text-white">{readinessPct}%</strong> (
                      {t('dashboard.stepsCount', {
                        done: completedActions,
                        total: adviceList.length,
                      })}
                      )
                    </span>
                  </div>
                </div>

                {/* Atmospheric Crop Photo Right Panel */}
                <div className="relative hidden lg:col-span-4 lg:block">
                  <img
                    src={cropGrapes}
                    alt={t('dashboard.cropImgAlt')}
                    className="h-full w-full object-cover object-bottom"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#1D2C12] via-[#1D2C12]/35 to-transparent" />
                </div>
              </div>
            </section>
          </Reveal>

          {/* Compact Farm Statistics Strip (5 metrics) */}
          <section
            aria-label={t('dashboard.title')}
            className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5"
          >
            <div className="rounded-2xl border border-cream-300/80 bg-white p-4 shadow-subtle">
              <p className="text-[12px] font-medium text-agri-800/75">{t('dashboard.statMinTemp')}</p>
              <p className="mt-1 text-2xl font-extrabold tracking-tight text-[#4A6B1F]">
                {riskData?.minTemp != null ? `${riskData.minTemp}°C` : '--'}
              </p>
            </div>
            <div className="rounded-2xl border border-cream-300/80 bg-white p-4 shadow-subtle">
              <p className="text-[12px] font-medium text-agri-800/75">{t('dashboard.statCurrentTemp')}</p>
              <p className="mt-1 text-2xl font-extrabold tracking-tight text-agri-900">
                {currentTemp != null ? `${currentTemp}°C` : '--'}
              </p>
            </div>
            <div className="rounded-2xl border border-cream-300/80 bg-white p-4 shadow-subtle">
              <p className="flex items-center gap-1 text-[12px] font-medium text-agri-800/75">
                <Droplets className="h-3.5 w-3.5 text-[#4A6B1F]" aria-hidden="true" />
                <span>{t('dashboard.statHumidity')}</span>
              </p>
              <p className="mt-1 text-2xl font-extrabold tracking-tight text-agri-900">
                {currentHumidity != null ? `${currentHumidity}%` : '--'}
              </p>
            </div>
            <div className="rounded-2xl border border-cream-300/80 bg-white p-4 shadow-subtle">
              <p className="text-[12px] font-medium text-agri-800/75">{t('dashboard.statDewPoint')}</p>
              <p className="mt-1 text-2xl font-extrabold tracking-tight text-agri-900">
                {currentDewPoint != null ? `${currentDewPoint}°C` : '--'}
              </p>
            </div>
            <div className="col-span-2 rounded-2xl border border-sage-200 bg-sage-50 p-4 shadow-subtle sm:col-span-1">
              <p className="flex items-center gap-1 text-[12px] font-semibold text-agri-900">
                <Mountain className="h-3.5 w-3.5 text-[#4A6B1F]" aria-hidden="true" />
                <span>{t('dashboard.statValleyScore')}</span>
              </p>
              {valleyPenalty !== null ? (
                <p className="mt-1 text-2xl font-extrabold tracking-tight text-agri-900">
                  {valleyPenalty > 0 ? `-${valleyPenalty.toFixed(1)}°C` : `${valleyPenalty.toFixed(1)}°C`}
                </p>
              ) : (
                <p className="mt-2 text-[12.5px] font-medium text-agri-800/75">
                  {t('unique.notAvailableLive')}
                </p>
              )}
            </div>
          </section>

          {/* Asymmetric Chart + Supporting Sidebar Column */}
          <div className="grid gap-6 xl:grid-cols-12">
            <div className="xl:col-span-8">
              <HourlyForecastChart
                hourly={hourly}
                from={riskData?.from}
                to={riskData?.to}
                crop={activeCrop}
                bands={riskData?.bands}
                simulated={Boolean(riskData?.simulated)}
              />
            </div>

            <aside className="space-y-5 xl:col-span-4">
              {/* Recent Alerts Summary */}
              <div className="rounded-2xl border border-cream-300/80 bg-white p-5 shadow-card">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-lg font-bold text-agri-900">
                    <Bell className="h-4 w-4 text-[#4A6B1F]" aria-hidden="true" />
                    <span>{t('dashboard.recentAlerts')}</span>
                  </h2>
                  <Link
                    to={`/alerts/${selectedFarmId || ''}`}
                    className="text-[12.5px] font-semibold text-[#4A6B1F] hover:underline"
                  >
                    {t('dashboard.viewAll')}
                  </Link>
                </div>

                <div className="mt-3 rounded-xl border border-cream-300 bg-cream-50 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-agri-900">
                      {riskData?.simulated
                        ? t('dashboard.practiceWarning')
                        : t('dashboard.overnightAdvisory')}
                    </span>
                    <RiskBadge level={riskData?.risk || 'LOW'} />
                  </div>
                  <p className="mt-2 text-[12.5px] text-agri-800/80">
                    {t('dashboard.languageLabel')}{' '}
                    {t(`languages.${selectedFarm?.language || 'mr'}`)} · {t('dashboard.minLabel')}{' '}
                    {riskData?.minTemp ?? '--'}°C
                  </p>
                </div>

                <Link
                  to={`/alerts/${selectedFarmId || ''}`}
                  className="fg-btn mt-3.5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#4A6B1F] px-4 py-2 font-semibold text-white shadow-sm transition-colors hover:bg-[#3C5818]"
                >
                  <span>{t('dashboard.openAlertHistory')}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {/* Farm Settings & Quick Links */}
              <div className="rounded-2xl border border-sage-200 bg-sage-50/90 p-5 shadow-subtle">
                <h2 className="flex items-center gap-2 text-lg font-bold text-agri-900">
                  <Settings className="h-4 w-4 text-[#4A6B1F]" aria-hidden="true" />
                  <span>{t('dashboard.farmProfile')}</span>
                </h2>
                <dl className="mt-3 space-y-2 text-[13px]">
                  <div className="flex justify-between gap-2 border-b border-sage-200 pb-1.5">
                    <dt className="text-agri-800/75">{t('dashboard.irrigationLabel')}</dt>
                    <dd className="font-semibold text-agri-900">
                      {selectedFarm?.irrigation ? t(`irrigation.${selectedFarm.irrigation}`) : '--'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 border-b border-sage-200 pb-1.5">
                    <dt className="text-agri-800/75">{t('dashboard.registeredPhone')}</dt>
                    <dd className="font-mono text-[12px] text-agri-900">
                      {selectedFarm?.phone || 'XXXXXXXXXX'}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    to="/register"
                    className="inline-flex flex-1 items-center justify-center rounded-full border border-sage-300 bg-white px-3 py-2 text-[12.5px] font-semibold text-agri-900 hover:bg-sage-50"
                  >
                    {t('dashboard.addNewPlot')}
                  </Link>
                  <Link
                    to="/weather"
                    className="inline-flex flex-1 items-center justify-center rounded-full bg-[#4A6B1F] px-3 py-2 text-[12.5px] font-semibold text-white hover:bg-[#3C5818]"
                  >
                    {t('dashboard.fullWeather')}
                  </Link>
                </div>
              </div>
            </aside>
          </div>

          <RiskExplanationSection
            farmId={selectedFarmId}
            reasons={riskData?.reasons || []}
            advice={adviceList}
            simulated={Boolean(riskData?.simulated)}
          />

          <UniqueFeaturesPanel farm={selectedFarm} riskData={riskData} />
        </>
      )}
    </div>
  );
}
