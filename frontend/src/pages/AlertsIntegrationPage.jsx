import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Bell, RefreshCw, ShieldCheck, Volume2 } from 'lucide-react';
import RiskBadge from '../components/RiskBadge';
import { useLanguage } from '../context/LanguageContext';
import { useFarms } from '../hooks/useFarms';
import { getFarmAlerts } from '../services/api';

/**
 * M4 INTEGRATION POINT — Alerts Page
 * -----------------------------------
 * Preserves /alerts and /alerts/:farmId routes, active farm context,
 * and the shared getFarmAlerts(farmId) helper while keeping the unified
 * Frost Guard visual identity.
 */
export default function AlertsIntegrationPage() {
  const { farmId: routeFarmId } = useParams();
  const { farms, selectedFarmId, selectedFarm, setSelectedFarmId, riskData } = useFarms();
  const { t, formatDateTime } = useLanguage();
  const activeFarmId = routeFarmId || selectedFarmId || farms[0]?.farmId || '';

  const [alertsState, setAlertsState] = useState({
    loading: false,
    items: [],
    error: '',
  });
  const [audioErrors, setAudioErrors] = useState({});

  useEffect(() => {
    if (routeFarmId && routeFarmId !== selectedFarmId) {
      setSelectedFarmId(routeFarmId);
    }
  }, [routeFarmId, selectedFarmId, setSelectedFarmId]);

  const loadAlerts = useCallback(
    async (farmId) => {
      if (!farmId) {
        setAlertsState({ loading: false, items: [], error: '' });
        setAudioErrors({});
        return;
      }
      setAlertsState((prev) => ({ ...prev, loading: true, error: '' }));
      setAudioErrors({});
      try {
        const result = await getFarmAlerts(farmId);
        setAlertsState({
          loading: false,
          items: result.alerts || [],
          error: '',
        });
      } catch (err) {
        setAlertsState({
          loading: false,
          items: [],
          error: err?.translationKey ? t(err.translationKey) : err?.message || t('errors.serverError'),
        });
      }
    },
    [t]
  );

  useEffect(() => {
    loadAlerts(activeFarmId);
  }, [activeFarmId, loadAlerts]);

  const topAdvice = riskData?.advice?.slice(0, 3) || [t('alerts.fallbackTip')];

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 text-agri-900 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-cream-300/80 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-sage-100 px-3 py-1 text-xs font-bold uppercase tracking-[0.1em] text-[#4A6B1F]">
            <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('alerts.eyebrow')}</span>
          </p>
          <h1 className="mt-2.5 text-3xl font-extrabold tracking-tight text-agri-900 sm:text-4xl">
            {t('alerts.title')}
          </h1>
          <p className="mt-1.5 text-[14.5px] text-agri-800/80">
            {t('alerts.subtitle')}{' '}
            <span className="font-semibold text-agri-900">
              {selectedFarm?.name || t('alerts.yourFarm')}
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => loadAlerts(activeFarmId)}
            disabled={!activeFarmId || alertsState.loading}
            className="fg-btn inline-flex items-center gap-1.5 rounded-full bg-[#4A6B1F] px-5 py-2 font-semibold text-white shadow-sm transition-colors hover:bg-[#3C5818] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${alertsState.loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{alertsState.loading ? t('alerts.refreshing') : t('alerts.refresh')}</span>
          </button>

          <Link
            to="/dashboard"
            className="fg-btn inline-flex items-center gap-1.5 rounded-full border border-cream-300 bg-white px-4 py-2 font-semibold text-agri-900 shadow-sm transition-colors hover:bg-sage-50"
          >
            <ArrowLeft className="h-4 w-4 text-[#4A6B1F]" aria-hidden="true" />
            <span>{t('alerts.backToDashboard')}</span>
          </Link>
        </div>
      </div>

      {alertsState.error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-4 text-[13px] font-medium text-red-800"
        >
          {alertsState.error}
        </div>
      )}

      {/* Alert History List */}
      <section aria-labelledby="alerts-list-heading" className="space-y-3">
        <h2 id="alerts-list-heading" className="text-xl font-bold tracking-tight text-agri-900">
          {t('alerts.recentWarnings')}
        </h2>

        {alertsState.loading && alertsState.items.length === 0 ? (
          <div className="h-28 animate-pulse rounded-2xl border border-cream-300/80 bg-white p-5" />
        ) : alertsState.items.length === 0 ? (
          <div className="rounded-2xl border border-cream-300/80 bg-white p-6 text-[14px] text-agri-800/80 shadow-subtle">
            {t('alerts.noAlerts')}
          </div>
        ) : (
          <ul className="space-y-3">
            {alertsState.items.map((alertItem, idx) => {
              const rawTime = alertItem.time || alertItem.timestamp || alertItem.createdAt;
              const itemKey = alertItem.alertId || `${rawTime || 'alert'}-${idx}`;
              const when = rawTime
                ? formatDateTime(rawTime, {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                  })
                : t('alerts.recent');
              const langCode = alertItem.language || selectedFarm?.language || 'mr';
              const audioUrl =
                typeof alertItem.audioUrl === 'string' ? alertItem.audioUrl.trim() : '';
              const audioFailed = Boolean(audioErrors[itemKey]);

              return (
                <li
                  key={itemKey}
                  className="rounded-2xl border border-cream-300/80 bg-white p-5 shadow-card"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <RiskBadge level={alertItem.risk || riskData?.risk || 'HIGH'} />
                      <span className="text-[15px] font-bold text-agri-900">
                        {selectedFarm?.name || t('alerts.farmWarningFallback')}
                      </span>
                    </div>
                    <span className="text-[12.5px] text-agri-800/70">{when}</span>
                  </div>

                  {alertItem.message && (
                    <p className="mt-3 text-[14px] leading-relaxed text-agri-900">
                      {alertItem.message}
                    </p>
                  )}

                  <p className="mt-2.5 text-[13px] text-agri-800/80">
                    {t('alerts.alertLanguage')}{' '}
                    <span className="font-semibold text-agri-900">
                      {t(`languages.${langCode}`)}
                    </span>
                    {riskData?.minTemp != null && (
                      <>
                        {' '}
                        · {t('alerts.minExpectedTemp')}{' '}
                        <span className="font-bold text-[#4A6B1F]">{riskData.minTemp}°C</span>
                      </>
                    )}
                  </p>

                  {audioUrl ? (
                    <div className="mt-3.5 rounded-xl border border-cream-300 bg-cream-50 p-3">
                      <p className="mb-1.5 inline-flex items-center gap-1.5 text-[12px] font-semibold text-agri-900">
                        <Volume2 className="h-3.5 w-3.5 text-[#4A6B1F]" aria-hidden="true" />
                        <span>{t('alerts.audioLabel')}</span>
                      </p>
                      {audioFailed ? (
                        <p
                          role="alert"
                          className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] font-medium text-amber-900"
                        >
                          {t('alerts.audioExpired')}
                        </p>
                      ) : (
                        <>
                          <audio
                            controls
                            preload="none"
                            src={audioUrl}
                            onError={() =>
                              setAudioErrors((prev) => ({ ...prev, [itemKey]: true }))
                            }
                            className="w-full"
                          />
                          <p className="mt-1.5 text-[11.5px] text-agri-800/70">
                            {t('alerts.audioExpiryNote')}
                          </p>
                        </>
                      )}
                    </div>
                  ) : (
                    <p className="mt-2.5 text-[12px] text-agri-800/65">
                      {t('alerts.audioUnavailable')}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Recommendations */}
      <section className="rounded-2xl border border-sage-200 bg-sage-50/90 p-6 shadow-subtle">
        <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight text-agri-900">
          <ShieldCheck className="h-5 w-5 text-[#4A6B1F]" aria-hidden="true" />
          <span>{t('alerts.recommendedTitle')}</span>
        </h2>
        <ul className="mt-3 space-y-2.5">
          {topAdvice.map((tip, index) => (
            <li
              key={index}
              className="rounded-xl border border-cream-300/80 bg-white px-4 py-3 text-[13.5px] text-agri-900 shadow-subtle"
            >
              {tip}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
