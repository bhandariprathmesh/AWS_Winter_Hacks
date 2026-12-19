import { useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Table2, Thermometer } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getRiskStyle } from './RiskBadge';

function formatShortHour(isoString) {
  if (!isoString) return '';
  const match = String(isoString).match(/T(\d{2}:\d{2})/);
  return match ? match[1] : '';
}

export const FALLBACK_CROP_BANDS = {
  grape: { moderate: 12, high: 8, critical: 4 },
  tomato: { moderate: 10, high: 4, critical: 2 },
  onion: { moderate: 6, high: 4, critical: 2 },
};

export function resolveCropBands(crop = 'grape', bands = null) {
  const fallback = FALLBACK_CROP_BANDS[String(crop).toLowerCase()] || FALLBACK_CROP_BANDS.grape;
  if (
    bands &&
    typeof bands.moderate === 'number' &&
    typeof bands.high === 'number' &&
    typeof bands.critical === 'number'
  ) {
    return bands;
  }
  return fallback;
}

function CustomForecastTooltip({ active, payload, label, t }) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  const riskStyle = getRiskStyle(row?.risk);

  return (
    <div className="rounded-2xl border border-cream-300 bg-white p-3.5 text-[12px] shadow-card">
      <div className="flex items-center justify-between gap-4 border-b border-cream-300/80 pb-1.5">
        <span className="text-[13px] font-bold text-agri-900">{label}</span>
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${riskStyle.bg} ${riskStyle.border} ${riskStyle.text}`}
        >
          {t(riskStyle.key)}
        </span>
      </div>
      <dl className="mt-2 space-y-1">
        <div className="flex justify-between gap-4">
          <dt className="text-agri-800/75">{t('chart.tempLabel')}</dt>
          <dd className="font-bold text-[#4A6B1F]">{row?.temp}°C</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-agri-800/75">{t('chart.dewLabel')}</dt>
          <dd className="font-semibold text-agri-900">{row?.dewPoint}°C</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-agri-800/75">{t('chart.humidityLabel')}</dt>
          <dd className="font-semibold text-agri-700">{row?.humidity}%</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-agri-800/75">{t('chart.windLabel')}</dt>
          <dd className="font-semibold text-sky-800">{row?.windSpeed} km/h</dd>
        </div>
      </dl>
    </div>
  );
}

export default function HourlyForecastChart({
  hourly = [],
  from,
  to,
  crop = 'grape',
  bands = null,
  simulated = false,
}) {
  const [showHumidity, setShowHumidity] = useState(true);
  const [showWind, setShowWind] = useState(true);
  const [showTable, setShowTable] = useState(false);
  const { t } = useLanguage();

  const activeBands = resolveCropBands(crop, bands);
  const threshold = activeBands.moderate;
  const cropName = t(`crops.${crop}.short`);

  const normalized = hourly.map((item) => ({
    time: item.time || formatShortHour(item.timestamp) || '00:00',
    temp: Number(item.temp ?? item.temperature ?? 0),
    dewPoint: Number(item.dewPoint ?? item.dew_point ?? 0),
    humidity: Number(item.humidity ?? 0),
    windSpeed: Number(item.windSpeed ?? item.wind ?? item.wind_speed ?? 0),
    risk: item.risk || 'LOW',
  }));

  const fromHour = formatShortHour(from);
  const toHour = formatShortHour(to);
  const hasFrom = normalized.some((d) => d.time === fromHour);
  const hasTo = normalized.some((d) => d.time === toHour);

  return (
    <section
      aria-labelledby="hourly-forecast-heading"
      className="rounded-2xl border border-cream-300/80 bg-white p-6 shadow-card"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="hourly-forecast-heading"
              className="flex items-center gap-2 text-xl font-bold tracking-tight text-agri-900"
            >
              <Thermometer className="h-5 w-5 text-[#4A6B1F]" aria-hidden="true" />
              <span>{t('chart.title')}</span>
            </h2>
            {simulated && (
              <span className="rounded-full border border-sage-300 bg-sage-100 px-2.5 py-0.5 text-[11px] font-semibold text-agri-800">
                {t('chart.practiceBadge')}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[13px] text-agri-800/75">
            {t('chart.subtitle', { crop: cropName, threshold })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const next = !(showHumidity || showWind);
              setShowHumidity(next);
              setShowWind(next);
            }}
            className="rounded-full border border-cream-300 bg-cream-50 px-3 py-1.5 text-[12px] font-semibold text-agri-900 transition-colors hover:bg-sage-50"
          >
            {showHumidity || showWind ? t('chart.tempFocus') : t('chart.allMetrics')}
          </button>
          <button
            type="button"
            aria-pressed={showHumidity}
            onClick={() => setShowHumidity((v) => !v)}
            className={`rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
              showHumidity
                ? 'border-sage-300 bg-sage-100 text-agri-800'
                : 'border-cream-300 bg-white text-agri-800/70'
            }`}
          >
            {t('chart.humidity')}
          </button>
          <button
            type="button"
            aria-pressed={showWind}
            onClick={() => setShowWind((v) => !v)}
            className={`rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
              showWind
                ? 'border-sky-300 bg-sky-50 text-sky-900'
                : 'border-cream-300 bg-white text-agri-800/70'
            }`}
          >
            {t('chart.wind')}
          </button>
          <button
            type="button"
            aria-expanded={showTable}
            onClick={() => setShowTable((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full border border-cream-300 bg-white px-3 py-1.5 text-[12px] font-semibold text-agri-900 transition-colors hover:bg-sage-50"
          >
            <Table2 className="h-3.5 w-3.5 text-[#4A6B1F]" aria-hidden="true" />
            <span>{showTable ? t('chart.hideTable') : t('chart.table')}</span>
          </button>
        </div>
      </div>

      {normalized.length === 0 ? (
        <p className="mt-5 rounded-xl bg-cream-50 p-4 text-[13px] text-agri-900">
          {t('chart.noData')}
        </p>
      ) : (
        <>
          <div className="mt-5 h-72 w-full sm:h-80">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={normalized} margin={{ top: 10, right: 14, left: -6, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4DFCE" vertical={false} />
                <XAxis dataKey="time" tick={{ fill: '#36452A', fontSize: 12 }} />
                <YAxis
                  yAxisId="temp"
                  unit="°C"
                  tick={{ fill: '#36452A', fontSize: 12 }}
                  domain={['auto', 'auto']}
                />
                <YAxis
                  yAxisId="pct"
                  orientation="right"
                  tick={{ fill: '#5C6855', fontSize: 11 }}
                  domain={[0, 100]}
                />
                <Tooltip content={<CustomForecastTooltip t={t} />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />

                {hasFrom && hasTo && (
                  <ReferenceArea
                    yAxisId="temp"
                    x1={fromHour}
                    x2={toHour}
                    fill="#FEE2E2"
                    fillOpacity={0.65}
                    stroke="#EA580C"
                    strokeOpacity={0.65}
                    label={{
                      value: t('chart.frostRiskWindow'),
                      position: 'insideTop',
                      fill: '#9A3412',
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  />
                )}

                <ReferenceLine
                  yAxisId="temp"
                  y={activeBands.moderate}
                  stroke="#D97706"
                  strokeDasharray="4 4"
                  label={{
                    value: `${t('risk.moderate')} (${activeBands.moderate}°C)`,
                    position: 'insideTopLeft',
                    fill: '#92400E',
                    fontSize: 11,
                  }}
                />
                <ReferenceLine
                  yAxisId="temp"
                  y={activeBands.high}
                  stroke="#EA580C"
                  strokeDasharray="4 4"
                  label={{
                    value: `${t('risk.high')} (${activeBands.high}°C)`,
                    position: 'insideTopLeft',
                    fill: '#9A3412',
                    fontSize: 11,
                  }}
                />
                <ReferenceLine
                  yAxisId="temp"
                  y={activeBands.critical}
                  stroke="#DC2626"
                  strokeDasharray="4 4"
                  label={{
                    value: `${t('risk.critical')} (${activeBands.critical}°C)`,
                    position: 'insideBottomLeft',
                    fill: '#991B1B',
                    fontSize: 11,
                  }}
                />

                <Area
                  yAxisId="temp"
                  type="monotone"
                  dataKey="temp"
                  name={t('chart.airTemp')}
                  fill="#D4E2BC"
                  fillOpacity={0.5}
                  stroke="#4A6B1F"
                  strokeWidth={2.8}
                  dot={{ r: 2.5, fill: '#FBF9F4', stroke: '#4A6B1F', strokeWidth: 2 }}
                  activeDot={{ r: 5, fill: '#1D2C12', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
                <Line
                  yAxisId="temp"
                  type="monotone"
                  dataKey="dewPoint"
                  name={t('chart.dewPoint')}
                  stroke="#1D2C12"
                  strokeWidth={2}
                  strokeDasharray="5 3"
                  dot={false}
                />
                {showHumidity && (
                  <Line
                    yAxisId="pct"
                    type="monotone"
                    dataKey="humidity"
                    name={t('chart.humidityUnit')}
                    stroke="#648536"
                    strokeWidth={2}
                    dot={false}
                  />
                )}
                {showWind && (
                  <Line
                    yAxisId="pct"
                    type="monotone"
                    dataKey="windSpeed"
                    name={t('chart.windUnit')}
                    stroke="#3B82A6"
                    strokeWidth={2}
                    dot={false}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <p className="mt-3 rounded-xl border border-cream-300 bg-cream-50 px-4 py-2.5 text-[12.5px] text-agri-800/85">
            <strong>{t('chart.farmerGuidePrefix')}</strong> {t('chart.farmerGuideBody')}
          </p>

          {showTable && (
            <div className="mt-4 overflow-x-auto rounded-xl border border-cream-300">
              <table className="w-full text-left text-[12.5px]">
                <caption className="bg-cream-50 px-3.5 py-2 text-left text-[12px] font-semibold text-agri-900">
                  {t('chart.tableCaption')}
                </caption>
                <thead className="border-b border-cream-300 bg-sage-50 text-[11.5px] font-semibold text-agri-900">
                  <tr>
                    <th scope="col" className="px-3.5 py-2">{t('chart.colHour')}</th>
                    <th scope="col" className="px-3.5 py-2">{t('chart.colTemp')}</th>
                    <th scope="col" className="px-3.5 py-2">{t('chart.colDewPoint')}</th>
                    <th scope="col" className="px-3.5 py-2">{t('chart.colHumidity')}</th>
                    <th scope="col" className="px-3.5 py-2">{t('chart.colWind')}</th>
                    <th scope="col" className="px-3.5 py-2">{t('chart.colRisk')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-300 bg-white">
                  {normalized.map((row, idx) => {
                    const riskStyle = getRiskStyle(row.risk);
                    return (
                      <tr key={`${row.time}-${idx}`} className="hover:bg-sage-50/70">
                        <th scope="row" className="px-3.5 py-2 font-semibold text-agri-900">
                          {row.time}
                        </th>
                        <td className="px-3.5 py-2 font-medium">{row.temp}</td>
                        <td className="px-3.5 py-2">{row.dewPoint}</td>
                        <td className="px-3.5 py-2">{row.humidity}</td>
                        <td className="px-3.5 py-2">{row.windSpeed}</td>
                        <td className="px-3.5 py-2 font-semibold">{t(riskStyle.key)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
