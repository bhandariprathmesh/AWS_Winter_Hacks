import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, ArrowRight, ShieldAlert, Thermometer } from 'lucide-react';
import lasalgaonOnionBulbs from '../assets/lasalgaon-onion-bulbs.jpg';
import { useFarms } from '../hooks/useFarms';
import Reveal from './Reveal';

const RISK_SCORE = {
  LOW: 1,
  MODERATE: 2,
  HIGH: 3,
  CRITICAL: 4,
};

const RISK_META = {
  LOW: { label: 'LOW', color: '#31966B', badgeBg: 'bg-[#E5EBDD]', text: 'text-[#244D36]' },
  MODERATE: { label: 'MODERATE', color: '#D5A52E', badgeBg: 'bg-[#FCF4DB]', text: 'text-[#73530C]' },
  HIGH: { label: 'HIGH', color: '#E58B35', badgeBg: 'bg-[#FDF0E3]', text: 'text-[#9A4E12]' },
  CRITICAL: { label: 'CRITICAL', color: '#D94A4A', badgeBg: 'bg-[#FBE8E8]', text: 'text-[#992222]' },
};

const CROP_THRESHOLD_TEMP = {
  grape: 4.5,
  onion: 5.5,
  tomato: 6.0,
};

function formatShortHour(isoString) {
  if (!isoString) return '';
  const match = String(isoString).match(/T(\d{2}:\d{2})/);
  return match ? match[1] : '';
}

function TempTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  const risk = RISK_META[row?.risk] || RISK_META.LOW;

  return (
    <div className="rounded-xl border border-[#E5EBDD] bg-[#FFFDF7] p-3 text-[12px] shadow-card">
      <div className="flex items-center justify-between gap-3 border-b border-[#E5EBDD] pb-1">
        <span className="font-semibold text-[#393D32]">{label}</span>
        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${risk.badgeBg} ${risk.text}`}>
          {risk.label}
        </span>
      </div>
      <dl className="mt-1.5 space-y-1">
        <div className="flex justify-between gap-4">
          <dt className="text-[#77796F]">Air Temp:</dt>
          <dd className="font-semibold text-[#D98B69]">{row?.temp}°C</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-[#77796F]">Dew Point:</dt>
          <dd className="font-semibold text-[#8C9B65]">{row?.dewPoint}°C</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-[#77796F]">Humidity:</dt>
          <dd className="font-medium text-[#393D32]">{row?.humidity}%</dd>
        </div>
      </dl>
    </div>
  );
}

function RiskTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  const risk = RISK_META[row?.risk] || RISK_META.LOW;

  return (
    <div className="rounded-xl border border-[#E5EBDD] bg-[#FFFDF7] p-3 text-[12px] shadow-card">
      <p className="font-semibold text-[#393D32]">{label}</p>
      <p className="mt-1 flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: risk.color }} />
        <span className={`font-semibold ${risk.text}`}>{risk.label} RISK</span>
      </p>
      <p className="mt-1 text-[#77796F]">
        Expected Temp: <span className="font-semibold text-[#393D32]">{row?.temp}°C</span>
      </p>
    </div>
  );
}

export default function LandingWeatherGraphs() {
  const { farms, selectedFarmId, selectedFarm, setSelectedFarmId, riskData, dataSource } =
    useFarms();

  const isLive = dataSource === 'live';
  const cropKey = String(riskData?.crop || selectedFarm?.crop || 'onion').toLowerCase();
  const threshold = CROP_THRESHOLD_TEMP[cropKey] ?? 5.5;

  const chartData = useMemo(() => {
    const raw = riskData?.hourly || [];
    return raw.map((item) => {
      const level = String(item.risk || 'LOW').toUpperCase();
      return {
        time: item.time || formatShortHour(item.timestamp) || '00:00',
        temp: Number(item.temp ?? item.temperature ?? 0),
        dewPoint: Number(item.dewPoint ?? item.dew_point ?? 0),
        humidity: Number(item.humidity ?? 0),
        risk: RISK_SCORE[level] ? level : 'LOW',
        riskValue: RISK_SCORE[level] || 1,
      };
    });
  }, [riskData]);

  return (
    <section
      id="smart-features"
      aria-labelledby="night-graphs-heading"
      className="relative border-y border-[#E5EBDD] bg-[#FAF6EA]/75 py-16 sm:py-20"
    >
      <div className="relative z-10 mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
        {/* Header + Data Source Indicator */}
        <Reveal>
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#8C9B65]">
                  Overnight Weather &amp; Frost Insights
                </p>
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${
                    isLive
                      ? 'border-[#8C9B65] bg-[#E5EBDD] text-[#393D32]'
                      : 'border-[#E7BC57] bg-[#FCF4DB] text-[#73530C]'
                  }`}
                >
                  {isLive ? 'LIVE BACKEND DATA' : 'DEMO DATA'}
                </span>
              </div>
              <h2
                id="night-graphs-heading"
                className="mt-2 text-[32px] font-extrabold leading-tight tracking-tight text-agri-900 sm:text-[38px]"
              >
                Nighttime Cooling &amp; Hourly Frost Risk.
              </h2>
              <p className="mt-1.5 text-[14.5px] leading-relaxed text-[#77796F]">
                {isLive
                  ? 'Live farm weather forecast showing overnight cooling and hourly frost risk levels.'
                  : 'Sample forecast curve (DEMO DATA) illustrating overnight temperature drops and hourly risk for Maharashtra plots.'}
              </p>
            </div>

            {farms.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="landing-farm-select" className="text-[12.5px] font-medium text-[#77796F]">
                  Plot preview:
                </label>
                <select
                  id="landing-farm-select"
                  value={selectedFarmId}
                  onChange={(e) => setSelectedFarmId(e.target.value)}
                  className="fg-input rounded-full border border-[#E5EBDD] bg-[#FFFDF7] px-4 py-1.5 text-[13px] font-semibold text-[#393D32] shadow-subtle"
                >
                  {farms.map((farm) => (
                    <option key={farm.farmId} value={farm.farmId}>
                      {farm.name} ({farm.crop})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </Reveal>

        {/* Two Recharts Graphs */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Nighttime Temperature Trend Graph */}
          <Reveal className="lg:col-span-6">
            <article className="flex h-full flex-col rounded-[24px] border border-[#E5EBDD] bg-[#FFFDF7]/95 p-5 shadow-card sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="flex items-center gap-2 text-[17px] font-semibold text-[#393D32]">
                    <Thermometer className="h-4.5 w-4.5 text-[#D98B69]" aria-hidden="true" />
                    <span>Nighttime Temperature Trend</span>
                  </h3>
                  <p className="mt-0.5 text-[13px] text-[#77796F]">
                    Air temperature vs. dew point across overnight hours ({cropKey} threshold:{' '}
                    {threshold}°C).
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[#F2F5F3] px-2.5 py-1 text-[11px] font-semibold text-[#393D32]">
                  {isLive ? 'Live' : 'DEMO DATA'}
                </span>
              </div>

              <div className="mt-4 h-[250px] w-full">
                {chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={chartData}
                      margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
                    >
                      <defs>
                        <linearGradient id="landingTempArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#D98B69" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#D98B69" stopOpacity={0.03} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5EBDD" />
                      <XAxis
                        dataKey="time"
                        tick={{ fontSize: 11, fill: '#77796F' }}
                        axisLine={{ stroke: '#E5EBDD' }}
                      />
                      <YAxis
                        domain={[0, 'auto']}
                        unit="°C"
                        tick={{ fontSize: 11, fill: '#77796F' }}
                        axisLine={{ stroke: '#E5EBDD' }}
                      />
                      <Tooltip content={<TempTooltip />} />
                      <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
                      <ReferenceLine
                        y={threshold}
                        stroke="#E7BC57"
                        strokeDasharray="4 4"
                        strokeWidth={2}
                        label={{
                          value: `Caution ${threshold}°C`,
                          position: 'insideTopRight',
                          fill: '#73530C',
                          fontSize: 10.5,
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="temp"
                        name="Air Temp (°C)"
                        stroke="#D98B69"
                        strokeWidth={2.5}
                        fill="url(#landingTempArea)"
                      />
                      <Line
                        type="monotone"
                        dataKey="dewPoint"
                        name="Dew Point (°C)"
                        stroke="#8C9B65"
                        strokeWidth={2}
                        strokeDasharray="5 4"
                        dot={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center rounded-xl bg-[#F2F5F3] text-[13px] text-[#77796F]">
                    No overnight hourly readings loaded yet.
                  </div>
                )}
              </div>
            </article>
          </Reveal>

          {/* Hourly Frost-Risk Level Graph */}
          <Reveal delayMs={80} className="lg:col-span-6">
            <article className="flex h-full flex-col justify-between rounded-[24px] border border-[#E5EBDD] bg-[#FFFDF7]/95 p-5 shadow-card sm:p-6">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="flex items-center gap-2 text-[17px] font-semibold text-[#393D32]">
                      <Activity className="h-4.5 w-4.5 text-[#8C9B65]" aria-hidden="true" />
                      <span>Hourly Frost-Risk Level</span>
                    </h3>
                    <p className="mt-0.5 text-[13px] text-[#77796F]">
                      Hour-by-hour risk rating across LOW, MODERATE, HIGH, and CRITICAL levels.
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#F2F5F3] px-2.5 py-1 text-[11px] font-semibold text-[#393D32]">
                    {isLive ? 'Live' : 'DEMO DATA'}
                  </span>
                </div>

                <div className="mt-4 h-[215px] w-full">
                  {chartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={chartData}
                        margin={{ top: 10, right: 12, left: -4, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5EBDD" vertical={false} />
                        <XAxis
                          dataKey="time"
                          tick={{ fontSize: 11, fill: '#77796F' }}
                          axisLine={{ stroke: '#E5EBDD' }}
                        />
                        <YAxis
                          domain={[0, 4]}
                          ticks={[1, 2, 3, 4]}
                          tickFormatter={(val) =>
                            val === 1
                              ? 'LOW'
                              : val === 2
                              ? 'MOD'
                              : val === 3
                              ? 'HIGH'
                              : val === 4
                              ? 'CRIT'
                              : ''
                          }
                          tick={{ fontSize: 10.5, fill: '#77796F' }}
                          axisLine={{ stroke: '#E5EBDD' }}
                        />
                        <Tooltip content={<RiskTooltip />} />
                        <Bar dataKey="riskValue" name="Frost Risk" radius={[6, 6, 0, 0]} maxBarSize={24}>
                          {chartData.map((entry) => (
                            <Cell
                              key={entry.time}
                              fill={(RISK_META[entry.risk] || RISK_META.LOW).color}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex h-full items-center justify-center rounded-xl bg-[#F2F5F3] text-[13px] text-[#77796F]">
                      No hourly risk levels available.
                    </div>
                  )}
                </div>
              </div>

              {/* Clear 4-level Risk Legend */}
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#E5EBDD] pt-3 text-[11.5px] font-medium text-[#393D32]">
                {Object.values(RISK_META).map((item) => (
                  <span key={item.label} className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </span>
                ))}
              </div>
            </article>
          </Reveal>
        </div>

        {/* Maharashtra Onion Cultivation Context Visual Strip */}
        <Reveal delayMs={120}>
          <div className="grid items-center gap-6 rounded-[24px] border border-[#E5EBDD] bg-[#FFFDF7]/95 p-5 shadow-subtle sm:grid-cols-12 sm:p-6">
            <div className="overflow-hidden rounded-2xl border border-[#E5EBDD] sm:col-span-4">
              <img
                src={lasalgaonOnionBulbs}
                alt="Freshly harvested Maharashtra red onion bulbs with green leaves in an onion field"
                className="aspect-[16/10] w-full object-cover"
              />
            </div>
            <div className="space-y-2 sm:col-span-8">
              <p className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.12em] text-[#8C9B65]">
                <ShieldAlert className="h-3.5 w-3.5 text-[#D98B69]" aria-hidden="true" />
                <span>Onion Frost Readiness · Maharashtra Rabi Belt</span>
              </p>
              <h3 className="text-[22px] font-bold text-agri-900">
                Why Nighttime Monitoring Matters for Onion Growers.
              </h3>
              <p className="text-[14px] leading-relaxed text-[#77796F]">
                During Rabi bulb initiation across Nashik and Lasalgaon, sudden pre-dawn dips
                below 5.5°C slow bulb sizing and scorch tender leaf tips. Tracking hourly risk
                helps farmers schedule light evening irrigation before frost sets in.
              </p>
              <div className="pt-1">
                <Link
                  to="/weather"
                  className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#393D32] underline decoration-[#8C9B65] decoration-2 underline-offset-4 hover:text-[#D98B69]"
                >
                  <span>Inspect full weather forecast page</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
