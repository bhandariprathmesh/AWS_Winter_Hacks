import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Sprout, Thermometer, TrendingUp } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLanguage } from '../../context/LanguageContext';
import { useFarms } from '../../hooks/useFarms';
import { resolveCropBands } from '../HourlyForecastChart';

const FEATURE_ICONS = [Thermometer, Sprout, Bell];

function formatHourShort(hourlyItem) {
  if (hourlyItem?.time) return hourlyItem.time;
  const match = String(hourlyItem?.timestamp || '').match(/T(\d{2}:\d{2})/);
  return match ? match[1] : '';
}

function ChartTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const point = payload[0]?.payload;
  if (!point) return null;
  return (
    <div className="rounded-xl bg-agri-900 px-3 py-2 text-xs font-semibold text-white shadow-lg">
      <p className="text-sm font-extrabold">{point.temp}°C</p>
      <p className="text-cream-200">{point.time}</p>
    </div>
  );
}

export default function TemperatureTrendSection() {
  const { farms, selectedFarmId, setSelectedFarmId, selectedFarm, riskData } = useFarms();
  const { t } = useLanguage();
  const features = t('trend.features');
  const activeBands = resolveCropBands(riskData?.crop || selectedFarm?.crop || 'grape', riskData?.bands);

  const hourlyPoints = useMemo(() => {
    const raw = riskData?.hourly || [];
    return raw.map((item) => ({
      time: formatHourShort(item) || '00:00',
      temp: Number(item.temp ?? item.temperature ?? 0),
    }));
  }, [riskData?.hourly]);

  const minForecastSlot = useMemo(() => {
    if (!hourlyPoints.length) return null;
    return hourlyPoints.reduce(
      (lowest, cur) => (cur.temp < lowest.temp ? cur : lowest),
      hourlyPoints[0]
    );
  }, [hourlyPoints]);

  const chartDomain = useMemo(() => {
    if (!hourlyPoints.length) return [0, 20];
    const temps = hourlyPoints.map((p) => p.temp);
    const minT = Math.floor(Math.min(0, ...temps));
    const maxT = Math.ceil(Math.max(12, ...temps) + 2);
    return [minT, maxT];
  }, [hourlyPoints]);

  return (
    <section
      id="smart-features"
      aria-labelledby="stay-ahead-heading"
      className="mx-auto mt-14 max-w-6xl px-4 sm:px-6"
    >
      <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
        <div className="space-y-5 lg:col-span-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-sage-100 px-3.5 py-1 text-xs font-bold text-agri-800">
            <span className="h-2 w-2 rounded-full bg-[#4a6b1f]" aria-hidden="true" />
            <span>{t('trend.pill')}</span>
          </div>

          <h2
            id="stay-ahead-heading"
            className="text-[clamp(1.65rem,1.2rem+1.5vw,2.35rem)] font-extrabold leading-tight tracking-tight text-agri-900"
          >
            {t('trend.heading')}
          </h2>

          <p className="text-base leading-relaxed text-agri-800/80">
            {t('trend.subtitle')}
          </p>

          <ul className="space-y-3 pt-1">
            {Array.isArray(features) &&
              features.map((feat, idx) => {
                const Icon = FEATURE_ICONS[idx] || Thermometer;
                return (
                  <li
                    key={idx}
                    className="flex items-start gap-3.5 rounded-2xl bg-white/85 p-3.5 shadow-sm ring-1 ring-cream-300/70"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sage-100 text-[#4a6b1f]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-agri-900">{feat.title}</h3>
                      <p className="text-xs text-agri-800/75">{feat.desc}</p>
                    </div>
                  </li>
                );
              })}
          </ul>
        </div>

        {/* Interactive Temperature Trend Card */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-cream-300/70 bg-white p-5 shadow-[0_16px_40px_-14px_rgba(29,44,18,0.14)] sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-[#4a6b1f]" aria-hidden="true" />
                <h3 className="text-base font-bold text-agri-900 sm:text-lg">
                  {t('trend.cardTitle')}
                </h3>
              </div>

              {farms.length > 0 && (
                <div className="max-w-full">
                  <label htmlFor="landing-farm-select" className="sr-only">
                    {t('trend.selectFarmLabel')}
                  </label>
                  <select
                    id="landing-farm-select"
                    value={selectedFarmId}
                    onChange={(e) => setSelectedFarmId(e.target.value)}
                    className="max-w-full rounded-full border border-cream-300 bg-cream-50 px-3.5 py-1.5 text-xs font-semibold text-agri-900 hover:border-[#4a6b1f]"
                  >
                    {farms.map((farm) => (
                      <option key={farm.farmId} value={farm.farmId}>
                        {farm.name} ({t(`crops.${farm.crop}.short`)})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {minForecastSlot && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-cream-50 px-3.5 py-2 text-xs text-agri-800">
                <span>
                  {t('trend.overnightLow')}{' '}
                  <strong className="font-bold text-agri-900">
                    {minForecastSlot.temp}°C {t('trend.at')} {minForecastSlot.time}
                  </strong>
                </span>
                <Link
                  to="/weather"
                  className="font-bold text-[#4a6b1f] hover:text-agri-900 hover:underline"
                >
                  {t('trend.openAnalytics')}
                </Link>
              </div>
            )}

            <div className="mt-4 h-64 w-full sm:h-72">
              {hourlyPoints.length === 0 ? (
                <div className="flex h-full items-center justify-center rounded-xl bg-cream-50 text-sm text-agri-800/75">
                  {t('trend.empty')}
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={hourlyPoints} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
                    <ReferenceArea
                      y1={activeBands.moderate}
                      y2={chartDomain[1]}
                      fill="#E6EED6"
                      fillOpacity={0.55}
                    />
                    <ReferenceArea
                      y1={activeBands.critical}
                      y2={activeBands.moderate}
                      fill="#FEF3C7"
                      fillOpacity={0.7}
                    />
                    <ReferenceArea
                      y1={chartDomain[0]}
                      y2={activeBands.critical}
                      fill="#FEE2E2"
                      fillOpacity={0.65}
                    />
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4DFCE" vertical={false} />
                    <XAxis
                      dataKey="time"
                      tick={{ fill: '#36452A', fontSize: 11 }}
                      tickLine={false}
                      axisLine={{ stroke: '#E4DFCE' }}
                    />
                    <YAxis
                      unit="°C"
                      domain={chartDomain}
                      tick={{ fill: '#36452A', fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip content={<ChartTooltip />} />
                    <Line
                      type="monotone"
                      dataKey="temp"
                      name={t('chart.airTemp')}
                      stroke="#2E4315"
                      strokeWidth={2.75}
                      dot={{ r: 3.5, fill: '#FBF9F4', stroke: '#4a6b1f', strokeWidth: 2 }}
                      activeDot={{ r: 6, fill: '#1D2C12', stroke: '#FFFFFF', strokeWidth: 2 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-5 text-xs font-semibold text-agri-800">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#4a6b1f]" aria-hidden="true" />
                {t('risk.low')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" aria-hidden="true" />
                {t('risk.moderate')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-orange-500" aria-hidden="true" />
                {t('risk.high')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-red-600" aria-hidden="true" />
                {t('risk.critical')}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
