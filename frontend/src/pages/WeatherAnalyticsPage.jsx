import { useMemo, useState } from 'react';
import { AlertTriangle, CloudSun, Droplets, Snowflake, Thermometer, Wind } from 'lucide-react';
import HourlyForecastChart from '../components/HourlyForecastChart';
import RiskBadge from '../components/RiskBadge';
import UniqueFeaturesPanel from '../components/UniqueFeaturesPanel';
import { useLanguage } from '../context/LanguageContext';
import { useFarms } from '../hooks/useFarms';

function getHourLabel(item) {
  if (item?.time) return item.time;
  const match = String(item?.timestamp || '').match(/T(\d{2}:\d{2})/);
  return match ? match[1] : '';
}

export default function WeatherAnalyticsPage() {
  const {
    farms,
    selectedFarmId,
    selectedFarm,
    setSelectedFarmId,
    riskData,
    dataSource,
    loadingRisk,
    simulating,
    error,
    loadFarms,
    refreshRisk,
    triggerSimulation,
  } = useFarms();
  const { t } = useLanguage();

  const [windowFilter, setWindowFilter] = useState('all');

  const rawHourly = riskData?.hourly || [];
  const filteredHourly = useMemo(() => {
    if (windowFilter === 'peak') {
      return rawHourly.filter((h) => {
        const hour = getHourLabel(h);
        return hour && (hour >= '22:00' || hour <= '07:00');
      });
    }
    return rawHourly;
  }, [rawHourly, windowFilter]);

  const cropKey = riskData?.crop || selectedFarm?.crop || 'grape';
  const currentTemp = rawHourly[0]?.temp ?? rawHourly[0]?.temperature ?? riskData?.minTemp ?? null;
  const minDewPoint =
    filteredHourly.length > 0
      ? Math.min(...filteredHourly.map((h) => Number(h.dewPoint ?? h.dew_point ?? 0)))
      : null;
  const maxHumidity =
    filteredHourly.length > 0
      ? Math.max(...filteredHourly.map((h) => Number(h.humidity ?? 0)))
      : null;
  const avgWind =
    filteredHourly.length > 0
      ? (
          filteredHourly.reduce(
            (acc, h) => acc + Number(h.windSpeed ?? h.wind ?? h.wind_speed ?? 0),
            0
          ) / filteredHourly.length
        ).toFixed(1)
      : null;

  return (
    <div className="mx-auto max-w-6xl space-y-7 px-4 py-8 text-agri-900 sm:px-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-cream-300/80 pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-sage-100 px-3 py-1 text-xs font-bold uppercase tracking-[0.1em] text-[#4A6B1F]">
            <CloudSun className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('weather.eyebrow')}</span>
          </p>
          {dataSource === 'demo' && (
            <span className="ml-2 inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900">
              {t('dashboard.demoDataBadge')}
            </span>
          )}
          <h1 className="mt-2.5 text-3xl font-extrabold tracking-tight text-agri-900 sm:text-4xl">
            {t('weather.title')}
          </h1>
          <p className="mt-1.5 text-[14.5px] text-agri-800/80">{t('weather.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="weather-farm-select" className="sr-only">
            {t('weather.selectFarmLabel')}
          </label>
          <select
            id="weather-farm-select"
            value={selectedFarmId}
            onChange={(e) => setSelectedFarmId(e.target.value)}
            disabled={farms.length === 0}
            className="fg-input rounded-full border border-cream-300 bg-white px-4 py-1.5 text-[13px] font-semibold text-agri-900 shadow-sm"
          >
            {farms.map((farm) => (
              <option key={farm.farmId} value={farm.farmId}>
                {farm.name} ({t(`crops.${farm.crop}.short`)})
              </option>
            ))}
          </select>

          <div
            className="inline-flex rounded-full border border-cream-300 bg-white p-1 text-[12px] shadow-sm"
            role="group"
            aria-label={t('weather.eyebrow')}
          >
            <button
              type="button"
              aria-pressed={windowFilter === 'all'}
              onClick={() => setWindowFilter('all')}
              className={`rounded-full px-3 py-1 font-semibold transition-colors ${
                windowFilter === 'all' ? 'bg-[#4A6B1F] text-white' : 'text-agri-900 hover:bg-sage-50'
              }`}
            >
              {t('weather.fullNight')}
            </button>
            <button
              type="button"
              aria-pressed={windowFilter === 'peak'}
              onClick={() => setWindowFilter('peak')}
              className={`rounded-full px-3 py-1 font-semibold transition-colors ${
                windowFilter === 'peak' ? 'bg-[#4A6B1F] text-white' : 'text-agri-900 hover:bg-sage-50'
              }`}
            >
              {t('weather.peakWindow')}
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              riskData?.simulated ? refreshRisk(selectedFarmId) : triggerSimulation()
            }
            disabled={loadingRisk || simulating || !selectedFarmId}
            className="fg-btn rounded-full border border-sage-300 bg-sage-100 px-4 py-1.5 font-semibold text-agri-900 shadow-sm transition-colors hover:bg-sage-200 disabled:opacity-60"
          >
            {simulating
              ? t('dashboard.loading')
              : riskData?.simulated
                ? t('weather.showTonightsForecast')
                : t('weather.testColdNight')}
          </button>
        </div>
      </div>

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

      {/* Weather Summary Metrics */}
      <section
        aria-label={t('weather.eyebrow')}
        className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5"
      >
        <div className="rounded-2xl border border-cream-300/80 bg-white p-4 shadow-subtle">
          <div className="flex items-center justify-between text-[12px] font-medium text-agri-800/75">
            <span>{t('weather.currentTemp')}</span>
            <Thermometer className="h-4 w-4 text-[#4A6B1F]" aria-hidden="true" />
          </div>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-agri-900">
            {currentTemp != null ? `${currentTemp}°C` : '--'}
          </p>
        </div>

        <div className="rounded-2xl border border-sage-200 bg-sage-50 p-4 shadow-subtle">
          <div className="flex items-center justify-between text-[12px] font-semibold text-agri-900">
            <span>{t('weather.minTemp')}</span>
            <Snowflake className="h-4 w-4 text-[#4A6B1F]" aria-hidden="true" />
          </div>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-[#4A6B1F]">
            {riskData?.minTemp != null ? `${riskData.minTemp}°C` : '--'}
          </p>
          <div className="mt-1.5">
            <RiskBadge level={riskData?.risk || 'LOW'} />
          </div>
        </div>

        <div className="rounded-2xl border border-cream-300/80 bg-white p-4 shadow-subtle">
          <div className="flex items-center justify-between text-[12px] font-medium text-agri-800/75">
            <span>{t('weather.humidity')}</span>
            <Droplets className="h-4 w-4 text-[#4A6B1F]" aria-hidden="true" />
          </div>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-agri-900">
            {maxHumidity != null ? `${maxHumidity}%` : '--'}
          </p>
          <p className="mt-0.5 text-[11.5px] text-agri-800/65">{t('weather.overnightPeak')}</p>
        </div>

        <div className="rounded-2xl border border-cream-300/80 bg-white p-4 shadow-subtle">
          <div className="flex items-center justify-between text-[12px] font-medium text-agri-800/75">
            <span>{t('weather.dewPoint')}</span>
            <Thermometer className="h-4 w-4 text-[#4A6B1F]" aria-hidden="true" />
          </div>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-agri-900">
            {minDewPoint != null ? `${minDewPoint}°C` : '--'}
          </p>
          <p className="mt-0.5 text-[11.5px] text-agri-800/65">{t('weather.dewPointNote')}</p>
        </div>

        <div className="col-span-2 rounded-2xl border border-cream-300/80 bg-white p-4 shadow-subtle sm:col-span-1">
          <div className="flex items-center justify-between text-[12px] font-medium text-agri-800/75">
            <span>{t('weather.windSpeed')}</span>
            <Wind className="h-4 w-4 text-[#4A6B1F]" aria-hidden="true" />
          </div>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-agri-900">
            {avgWind != null ? `${avgWind} km/h` : '--'}
          </p>
          <p className="mt-0.5 text-[11.5px] text-agri-800/65">
            {t(`weather.thresholdNotes.${cropKey}`)}
          </p>
        </div>
      </section>

      {/* Main Hourly Temperature Chart */}
      <HourlyForecastChart
        hourly={filteredHourly}
        from={riskData?.from}
        to={riskData?.to}
        crop={cropKey}
        bands={riskData?.bands}
        simulated={Boolean(riskData?.simulated)}
      />

      {/* Simple Jargon-Free Weather Explanation */}
      <section className="rounded-2xl border border-sage-200 bg-sage-50/90 p-6 shadow-subtle">
        <h2 className="text-xl font-bold tracking-tight text-agri-900">{t('weather.howTitle')}</h2>
        <div className="mt-3 grid gap-4 text-[13.5px] leading-relaxed text-agri-800/90 md:grid-cols-3">
          <p>
            <strong className="text-agri-900">{t('weather.dewPointTerm')}</strong>{' '}
            {t('weather.dewPointDesc')}
          </p>
          <p>
            <strong className="text-agri-900">{t('weather.calmWindsTerm')}</strong>{' '}
            {t('weather.calmWindsDesc')}
          </p>
          <p>
            <strong className="text-agri-900">{t('weather.riskWindowTerm')}</strong>{' '}
            {t('weather.riskWindowDesc')}
          </p>
        </div>
      </section>

      <UniqueFeaturesPanel farm={selectedFarm} riskData={riskData} />
    </div>
  );
}
