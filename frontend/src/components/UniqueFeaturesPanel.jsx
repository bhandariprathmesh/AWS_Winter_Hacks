import { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Clock, Mountain, Pause, Play, Volume2 } from 'lucide-react';
import replayDemo from '../../../docs/replay_demo.json';
import { useLanguage } from '../context/LanguageContext';
import { useFarms } from '../hooks/useFarms';
import RiskBadge, { getRiskStyle } from './RiskBadge';

function getSlotHour(item) {
  if (item?.time) return item.time;
  const match = String(item?.timestamp || '').match(/T(\d{2}:\d{2})/);
  return match ? match[1] : '';
}

export default function UniqueFeaturesPanel({ farm, riskData }) {
  const { t } = useLanguage();
  const { dataSource } = useFarms();
  const preview = riskData?.previewMeta || {};
  const hourly = riskData?.hourly || [];
  const valleyPenalty =
    typeof riskData?.valleyPenalty === 'number' ? riskData.valleyPenalty : null;

  const [replayIndex, setReplayIndex] = useState(0);
  const [isPlayingReplay, setIsPlayingReplay] = useState(false);
  const [voiceLang, setVoiceLang] = useState(farm?.language || 'mr');
  const [voiceStatusKey, setVoiceStatusKey] = useState('');

  useEffect(() => {
    if (farm?.language) {
      setVoiceLang(farm.language);
    }
  }, [farm?.language]);

  const replayData = useMemo(() => {
    const past = riskData?.pastNightHourly || preview.pastNightHourly || [];
    if (past.length === 0 && dataSource !== 'demo') {
      return [];
    }
    const pastByHour = new Map(past.map((p) => [getSlotHour(p), Number(p.temp ?? p.temperature)]));

    return hourly
      .filter((h) => {
        const hour = getSlotHour(h);
        return pastByHour.has(hour) || (hour && (hour >= '22:00' || hour <= '06:00'));
      })
      .map((h) => {
        const hour = getSlotHour(h);
        return {
          time: hour,
          tonight: Number(h.temp ?? h.temperature ?? 0),
          lastNight: pastByHour.has(hour)
            ? pastByHour.get(hour)
            : Number((Number(h.temp ?? h.temperature ?? 6) + 1.4).toFixed(1)),
          risk: h.risk || 'LOW',
        };
      });
  }, [hourly, preview.pastNightHourly, riskData?.pastNightHourly, dataSource]);

  useEffect(() => {
    setReplayIndex(0);
    setIsPlayingReplay(false);
  }, [farm?.farmId, riskData?.simulated]);

  useEffect(() => {
    if (!isPlayingReplay || replayData.length <= 1) return undefined;
    const timer = setInterval(() => {
      setReplayIndex((prev) => {
        if (prev >= replayData.length - 1) {
          setIsPlayingReplay(false);
          return prev;
        }
        return prev + 1;
      });
    }, 900);
    return () => clearInterval(timer);
  }, [isPlayingReplay, replayData.length]);

  const activeReplayPoint = replayData[Math.min(replayIndex, Math.max(0, replayData.length - 1))];
  const replayDelta = activeReplayPoint
    ? Number((activeReplayPoint.tonight - activeReplayPoint.lastNight).toFixed(1))
    : 0;

  const valleyFactors = [
    {
      label: t('unique.coldAirDrainage'),
      value:
        valleyPenalty === null
          ? '--'
          : valleyPenalty >= 1.5
            ? t('unique.highPooling')
            : valleyPenalty >= 0.5
              ? t('unique.moderateSlope')
              : t('unique.elevatedRidge'),
    },
    {
      label: t('unique.overnightWind'),
      value: hourly.some((h) => Number(h.windSpeed ?? h.wind ?? h.wind_speed ?? 5) <= 3)
        ? t('unique.calmWind')
        : t('unique.lightBreeze'),
    },
    {
      label: t('unique.irrigationEffect'),
      value: farm?.irrigation === 'drip' ? t('unique.dripWarmth') : t('unique.surfaceMoisture'),
    },
  ];

  const localizedTexts = preview.localizedSummaries || {
    mr: `${farm?.name || 'शेत'} साठी किमान तापमान ${riskData?.minTemp ?? '--'}°C राहण्याचा अंदाज आहे.`,
    hi: `${farm?.name || 'खेत'} के लिए न्यूनतम तापमान ${riskData?.minTemp ?? '--'}°C रहने का अनुमान है।`,
    en: `Minimum temperature forecast for ${farm?.name || 'this farm'} is ${riskData?.minTemp ?? '--'}°C (${riskData?.risk || 'LOW'} risk).`,
  };

  const handlePlayVoicePreview = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceStatusKey('unique.voiceUnavailable');
      return;
    }
    const text = localizedTexts[voiceLang] || localizedTexts.hi;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = voiceLang === 'mr' ? 'mr-IN' : voiceLang === 'hi' ? 'hi-IN' : 'en-IN';
      utterance.rate = 0.92;
      utterance.onstart = () => setVoiceStatusKey('unique.voicePlaying');
      utterance.onend = () => setVoiceStatusKey('unique.voiceFinished');
      utterance.onerror = () => setVoiceStatusKey('unique.voiceError');
      window.speechSynthesis.speak(utterance);
    } catch {
      setVoiceStatusKey('unique.voiceUnable');
    }
  };

  const handleStopVoice = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setVoiceStatusKey('unique.voiceStopped');
    }
  };

  return (
    <section aria-labelledby="unique-features-heading" className="space-y-5">
      <div>
        <h2
          id="unique-features-heading"
          className="text-2xl font-extrabold tracking-tight text-agri-900"
        >
          {t('unique.heading')}
        </h2>
        <p className="mt-1 text-[13.5px] text-agri-800/75">{t('unique.subheading')}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 1. Valley Score */}
        <article className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-agri-900 to-agri-800 p-6 text-cream-50 shadow-editorial">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-xl font-bold text-white">
                <Mountain className="h-5 w-5 text-[#B8D98A]" aria-hidden="true" />
                <span>{t('unique.valleyScore')}</span>
              </h3>
              <span className="rounded-full bg-white/15 px-3 py-0.5 text-[11.5px] font-semibold text-sage-100">
                {t('unique.terrainCooling')}
              </span>
            </div>

            {valleyPenalty !== null ? (
              <>
                <div className="mt-4 flex items-end justify-between gap-4">
                  <div>
                    <p className="text-4xl font-extrabold leading-none text-[#B8D98A]">
                      {valleyPenalty > 0 ? `-${valleyPenalty.toFixed(1)}°C` : `${valleyPenalty.toFixed(1)}°C`}
                    </p>
                    <p className="mt-1.5 text-[13px] font-medium text-sage-100">
                      {preview.valleyLabel || t('unique.valleyIndexDefault')}
                    </p>
                  </div>
                  <div className="w-36">
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/15">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, Math.max(0, (valleyPenalty / 2) * 100))}%`,
                          backgroundColor:
                            valleyPenalty >= 1.5 ? '#EA580C' : valleyPenalty >= 0.5 ? '#D97706' : '#84B049',
                        }}
                      />
                    </div>
                    <p className="mt-1 text-right text-[11px] text-sage-200/80">
                      {t('unique.higherColder')}
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-[13px] leading-relaxed text-sage-100/90">
                  {preview.valleyNote || t('unique.valleyNoteDefault')}
                </p>
              </>
            ) : (
              <p className="mt-4 rounded-xl bg-black/25 p-3.5 text-[13px] text-sage-100">
                {t('unique.notAvailableLive')}
              </p>
            )}
          </div>

          <dl className="mt-5 grid grid-cols-3 gap-2.5 border-t border-white/15 pt-4 text-[11.5px]">
            {valleyFactors.map((factor) => (
              <div key={factor.label} className="rounded-xl bg-black/25 p-2.5">
                <dt className="text-sage-200/80">{factor.label}</dt>
                <dd className="mt-0.5 font-semibold text-white">{factor.value}</dd>
              </div>
            ))}
          </dl>
        </article>

        {/* 2. Hour-wise Risk Window */}
        <article className="rounded-2xl border border-cream-300/80 bg-white p-6 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-xl font-bold text-agri-900">
              <Clock className="h-5 w-5 text-[#4A6B1F]" aria-hidden="true" />
              <span>{t('unique.hourWindow')}</span>
            </h3>
            <span className="rounded-full bg-sage-100 px-3 py-0.5 text-[11.5px] font-semibold text-agri-800">
              {t('unique.overnightHours')}
            </span>
          </div>
          <p className="mt-1 text-[13px] text-agri-800/75">{t('unique.hourWindowSubtitle')}</p>

          {hourly.length === 0 ? (
            <p className="mt-4 rounded-xl bg-cream-50 p-3 text-[13px] text-agri-900">
              {t('unique.noTimeline')}
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
              {hourly.map((slot, idx) => {
                const style = getRiskStyle(slot.risk);
                const slotHour = getSlotHour(slot) || '--:--';
                const slotTemp = Number(slot.temp ?? slot.temperature ?? 0);
                const prevTemp =
                  idx > 0
                    ? Number(hourly[idx - 1].temp ?? hourly[idx - 1].temperature ?? slotTemp)
                    : slotTemp;
                const stepDelta = Number((slotTemp - prevTemp).toFixed(1));
                return (
                  <div
                    key={`${slotHour}-${idx}`}
                    className={`rounded-xl border p-2.5 text-center transition-transform hover:-translate-y-0.5 ${style.bg} ${style.border}`}
                  >
                    <p className="text-[11px] font-semibold text-agri-900">{slotHour}</p>
                    <p className={`mt-0.5 text-[15px] font-bold ${style.text}`}>
                      {slotTemp}°C
                    </p>
                    <p className="text-[10px] text-agri-800/70">
                      {idx === 0 ? t('unique.start') : `${stepDelta > 0 ? '+' : ''}${stepDelta}°`}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </article>

        {/* 3. Past-Night Replay */}
        <article className="rounded-2xl border border-cream-300/80 bg-white p-6 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xl font-bold text-agri-900">{t('unique.pastNightReplay')}</h3>
            <span className="rounded-full bg-sage-100 px-3 py-0.5 text-[11.5px] font-semibold text-agri-800">
              {t('unique.nightComparison')}
            </span>
          </div>
          <p className="mt-1 text-[13px] text-agri-800/75">{t('unique.replaySubtitle')}</p>

          {replayData.length > 0 ? (
            <>
              <div className="mt-4 h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={replayData} margin={{ top: 6, right: 10, left: -14, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4DFCE" />
                    <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#36452A' }} />
                    <YAxis unit="°C" tick={{ fontSize: 11, fill: '#36452A' }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line
                      type="monotone"
                      dataKey="tonight"
                      name={t('unique.tonight')}
                      stroke="#4A6B1F"
                      strokeWidth={2.5}
                    />
                    <Line
                      type="monotone"
                      dataKey="lastNight"
                      name={t('unique.lastNight')}
                      stroke="#8EA374"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4 space-y-2.5 rounded-xl border border-cream-300 bg-cream-50 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-agri-900">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (replayIndex >= replayData.length - 1) setReplayIndex(0);
                        setIsPlayingReplay((v) => !v);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-[#4A6B1F] px-3 py-1 text-[12px] font-semibold text-white hover:bg-[#3C5818]"
                    >
                      {isPlayingReplay ? (
                        <>
                          <Pause className="h-3 w-3" aria-hidden="true" />
                          <span>{t('unique.pause')}</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3 w-3" aria-hidden="true" />
                          <span>{t('unique.play')}</span>
                        </>
                      )}
                    </button>
                    <label htmlFor="replay-scrubber" className="font-semibold">
                      {activeReplayPoint?.time}
                    </label>
                  </div>

                  <span>
                    {t('unique.tonightWord')} <strong>{activeReplayPoint?.tonight}°C</strong>{' '}
                    {t('unique.vs')} {activeReplayPoint?.lastNight}°C (
                    <strong className={replayDelta <= 0 ? 'text-red-700' : 'text-[#4A6B1F]'}>
                      {replayDelta > 0 ? `+${replayDelta}` : replayDelta}°C
                    </strong>
                    )
                  </span>
                </div>

                <input
                  id="replay-scrubber"
                  type="range"
                  min={0}
                  max={Math.max(0, replayData.length - 1)}
                  value={Math.min(replayIndex, Math.max(0, replayData.length - 1))}
                  onChange={(e) => {
                    setIsPlayingReplay(false);
                    setReplayIndex(Number(e.target.value));
                  }}
                  className="w-full accent-[#4A6B1F]"
                />
              </div>
            </>
          ) : (
            <p className="mt-4 text-[13px] text-agri-800/75">
              {dataSource === 'live' ? t('unique.notAvailableLive') : t('unique.noReplay')}
            </p>
          )}
        </article>

        {/* 4. Marathi Text & Hindi Voice */}
        <article className="rounded-2xl border border-cream-300/80 bg-white p-6 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-xl font-bold text-agri-900">
              <Volume2 className="h-5 w-5 text-[#4A6B1F]" aria-hidden="true" />
              <span>{t('unique.voiceTitle')}</span>
            </h3>
            <span className="rounded-full bg-sage-100 px-3 py-0.5 text-[11.5px] font-semibold text-agri-800">
              {t('unique.voiceBadge')}
            </span>
          </div>
          <p className="mt-1 text-[13px] text-agri-800/75">{t('unique.voiceSubtitle')}</p>

          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={t('unique.voiceBadge')}>
            {['mr', 'hi', 'en'].map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={voiceLang === code}
                onClick={() => setVoiceLang(code)}
                className={`rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors ${
                  voiceLang === code
                    ? 'border-[#4A6B1F] bg-[#4A6B1F] text-white'
                    : 'border-cream-300 bg-cream-50 text-agri-900 hover:bg-sage-50'
                }`}
              >
                {t(`languages.${code}`)}
              </button>
            ))}
          </div>

          <blockquote
            lang={voiceLang}
            className="mt-4 rounded-xl border-l-4 border-[#4A6B1F] bg-cream-50 p-4 text-[14px] leading-relaxed text-agri-900"
          >
            {localizedTexts[voiceLang]}
          </blockquote>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handlePlayVoicePreview}
              className="fg-btn inline-flex items-center gap-1.5 rounded-full bg-[#4A6B1F] px-4 py-2 font-semibold text-white shadow-sm transition-colors hover:bg-[#3C5818]"
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              <span>{t('unique.listenIn', { lang: t(`languages.${voiceLang}`) })}</span>
            </button>
            <button
              type="button"
              onClick={handleStopVoice}
              className="fg-btn inline-flex items-center rounded-full border border-cream-300 bg-white px-4 py-2 font-semibold text-agri-900 hover:bg-sage-50"
            >
              {t('unique.stop')}
            </button>
          </div>

          {voiceStatusKey && (
            <p className="mt-2.5 text-[12px] font-medium text-[#4A6B1F]" role="status">
              {t(voiceStatusKey)}
            </p>
          )}
        </article>
      </div>

      {/* Read-only Recorded Weather Replay Demo (docs/replay_demo.json) */}
      <article className="rounded-2xl border border-cream-300/80 bg-white p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-agri-900">
              {t('unique.replayDemoTitle')} ({replayDemo.date})
            </h3>
            <p className="mt-0.5 text-[13px] text-agri-800/75">
              {replayDemo.reasons?.[0]}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-0.5 text-[11.5px] font-semibold text-amber-900">
              {t('unique.recordedWeatherLabel')}
            </span>
            <RiskBadge level={replayDemo.risk || 'LOW'} />
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-cream-300 bg-cream-50 p-3">
            <p className="text-[11.5px] font-medium text-agri-800/75">{t('dashboard.statMinTemp')}</p>
            <p className="mt-0.5 text-xl font-extrabold text-[#4A6B1F]">{replayDemo.minTemp}°C</p>
          </div>
          <div className="rounded-xl border border-cream-300 bg-cream-50 p-3">
            <p className="text-[11.5px] font-medium text-agri-800/75">{t('dashboard.riskWindow')}</p>
            <p className="mt-0.5 text-[13px] font-bold text-agri-900">
              {replayDemo.from?.slice(11)} – {replayDemo.to?.slice(11)}
            </p>
          </div>
          <div className="rounded-xl border border-cream-300 bg-cream-50 p-3">
            <p className="text-[11.5px] font-medium text-agri-800/75">{t('crops.grape.short')}</p>
            <p className="mt-0.5 text-[13px] font-bold text-agri-900">Niphad ({replayDemo.farmId})</p>
          </div>
        </div>

        {Array.isArray(replayDemo.hourly) && replayDemo.hourly.length > 0 && (
          <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-8">
            {replayDemo.hourly.slice(0, 16).map((slot) => (
              <div
                key={slot.time}
                className="rounded-lg border border-cream-300 bg-cream-50 p-2 text-center"
              >
                <p className="text-[10.5px] font-semibold text-agri-800/80">{slot.time.slice(11)}</p>
                <p className="text-[13px] font-bold text-agri-900">{slot.temp}°C</p>
              </div>
            ))}
          </div>
        )}
      </article>
    </section>
  );
}
