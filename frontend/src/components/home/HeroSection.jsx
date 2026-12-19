import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Snowflake } from 'lucide-react';
import heroFarmImg from '../../assets/images/hero-winter-farm.jpg';
import { useLanguage } from '../../context/LanguageContext';
import { useFarms } from '../../hooks/useFarms';
import RiskBadge from '../RiskBadge';

function formatHourShort(hourlyItem) {
  if (hourlyItem?.time) return hourlyItem.time;
  const match = String(hourlyItem?.timestamp || '').match(/T(\d{2}:\d{2})/);
  return match ? match[1] : '';
}

function buildSparklineGeometry(points) {
  if (!points.length) return { line: '', area: '', minPoint: null };
  const width = 260;
  const height = 64;
  const padX = 8;
  const padY = 8;

  const temps = points.map((p) => p.temp);
  const minVal = Math.min(...temps);
  const maxVal = Math.max(...temps);
  const span = Math.max(1, maxVal - minVal);

  const coords = points.map((pt, idx) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y = padY + ((maxVal - pt.temp) / span) * (height - padY * 2);
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), ...pt };
  });

  const line = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`)
    .join(' ');
  const area = `${line} L ${coords[coords.length - 1].x} ${height} L ${coords[0].x} ${height} Z`;

  let minPoint = coords[0];
  for (const c of coords) {
    if (c.temp < minPoint.temp) minPoint = c;
  }

  return { line, area, minPoint };
}

export default function HeroSection() {
  const { selectedFarm, riskData, loadingRisk } = useFarms();
  const { lang, t } = useLanguage();
  const isDevanagari = lang === 'hi' || lang === 'mr';

  const hourlyPoints = useMemo(() => {
    const raw = riskData?.hourly || [];
    return raw.map((item) => ({
      time: formatHourShort(item) || '00:00',
      temp: Number(item.temp ?? item.temperature ?? 0),
    }));
  }, [riskData?.hourly]);

  const sparkline = useMemo(() => buildSparklineGeometry(hourlyPoints), [hourlyPoints]);

  const sparkLabels = useMemo(() => {
    if (hourlyPoints.length < 2) return [];
    const lastIdx = hourlyPoints.length - 1;
    const indices = Array.from(
      new Set([0, Math.floor(lastIdx / 3), Math.floor((lastIdx * 2) / 3), lastIdx])
    );
    return indices.map((idx) => hourlyPoints[idx].time);
  }, [hourlyPoints]);

  const cropLabel = selectedFarm
    ? t(`crops.${selectedFarm.crop}.short`)
    : '';
  const stageLabel = selectedFarm
    ? t(`crops.${selectedFarm.crop}.stages.${selectedFarm.stage}`)
    : '';

  return (
    <section className="relative flex min-h-[82dvh] items-center overflow-hidden bg-[#142d28] lg:min-h-[88dvh]">
      <img
        src={heroFarmImg}
        alt={t('hero.imgAlt')}
        width={1344}
        height={756}
        {...{ fetchpriority: 'high' }}
        style={{ filter: 'saturate(0.75) brightness(0.85) hue-rotate(10deg)' }}
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      {/* Cool blue-green winter gradient overlay hiding any warm sun/sky glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(105deg, rgba(20, 45, 40, 0.78) 0%, rgba(22, 52, 56, 0.58) 52%, rgba(30, 60, 80, 0.42) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-bl from-[rgba(26,54,74,0.48)] via-transparent to-[rgba(18,38,34,0.38)]"
      />

      {/* Very subtle ground fog layer (lower 40%, opacity 0.12, slow drift) */}
      <div className="hero-fog" aria-hidden="true" />

      <div className="relative z-[2] mx-auto grid w-full max-w-6xl items-end gap-8 px-4 pb-12 pt-12 sm:px-6 sm:pb-16 sm:pt-16 lg:grid-cols-12 lg:gap-10">
        {/* Left Hero Messaging */}
        <div className="space-y-5 lg:col-span-7 lg:self-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-cream-50 shadow-sm backdrop-blur-md">
            <Snowflake className="h-3.5 w-3.5 text-[#bfe388]" aria-hidden="true" />
            <span>{t('hero.badge')}</span>
          </p>

          <h1 className="text-[clamp(2.15rem,1.35rem+2.6vw,3.65rem)] font-extrabold leading-[1.1] tracking-tight text-white">
            {t('hero.titleLead')} <br className="hidden sm:inline" />
            {t('hero.titleConnector')}{' '}
            <span
              className={
                isDevanagari
                  ? 'font-sans not-italic font-semibold text-[#bfe388]'
                  : 'font-serifAccent text-[1.1em] font-normal italic tracking-normal text-[#bfe388]'
              }
            >
              {t('hero.titleAccent')}
            </span>
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">
            {t('hero.subtitle')}
          </p>

          <div className="flex flex-wrap items-center gap-3.5 pt-1">
            <Link
              to="/register"
              className="fg-btn inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[#4a6b1f] px-6 py-3 text-base font-bold text-white shadow-lg transition-colors hover:bg-[#3c5818]"
            >
              <ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" />
              <span>{t('hero.primaryCta')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/dashboard"
              className="fg-btn inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-base font-semibold text-agri-900 shadow-md transition-colors hover:bg-cream-50"
            >
              <span>{t('hero.secondaryCta')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <p className="text-xs font-medium text-white/80 sm:text-sm">
            {t('hero.tagline')}
          </p>
        </div>

        {/* Bottom-Right Floating Glass Card: Tonight's Frost Outlook */}
        <div className="lg:col-span-5 lg:self-end lg:justify-self-end">
          <aside
            aria-label={t('hero.outlookTitle')}
            className="w-full max-w-md rounded-2xl border border-white/65 bg-cream-50/90 p-5 text-agri-900 shadow-[0_24px_54px_-14px_rgba(12,24,10,0.45)] backdrop-blur-md"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-agri-800">
                <Snowflake className="h-4 w-4 shrink-0 text-[#4a6b1f]" aria-hidden="true" />
                <span>{t('hero.outlookTitle')}</span>
              </span>
              {selectedFarm && (
                <span className="truncate rounded-full bg-sage-100 px-2.5 py-0.5 text-[11px] font-semibold text-agri-800">
                  {selectedFarm.name}
                </span>
              )}
            </div>

            {riskData ? (
              <>
                <div className="mt-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-agri-800/75">{t('hero.minimum')}</p>
                    <p className="text-4xl font-extrabold tracking-tight text-agri-900">
                      {riskData.minTemp != null ? `${riskData.minTemp}°C` : '--'}
                    </p>
                  </div>
                  <RiskBadge level={riskData.risk || 'LOW'} size="lg" />
                </div>

                <div className="mt-4 rounded-xl bg-white/85 p-3 ring-1 ring-cream-300/80">
                  {loadingRisk && hourlyPoints.length === 0 ? (
                    <p className="py-5 text-center text-xs font-medium text-agri-800/70">
                      {t('hero.loadingCurve')}
                    </p>
                  ) : sparkline.line ? (
                    <>
                      <svg
                        viewBox="0 0 260 64"
                        className="h-16 w-full overflow-visible"
                        role="img"
                        aria-label={t('hero.sparklineAlt')}
                      >
                        <defs>
                          <linearGradient id="fgHeroSparkFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#4a6b1f" stopOpacity="0.28" />
                            <stop offset="100%" stopColor="#4a6b1f" stopOpacity="0.02" />
                          </linearGradient>
                        </defs>
                        <path d={sparkline.area} fill="url(#fgHeroSparkFill)" />
                        <path
                          d={sparkline.line}
                          fill="none"
                          stroke="#4a6b1f"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        {sparkline.minPoint && (
                          <circle
                            cx={sparkline.minPoint.x}
                            cy={sparkline.minPoint.y}
                            r="4"
                            fill="#FBF9F4"
                            stroke="#C2410C"
                            strokeWidth="2.5"
                          />
                        )}
                      </svg>
                      <div className="mt-1 flex items-center justify-between text-[11px] font-semibold text-agri-800/70">
                        {sparkLabels.map((lbl) => (
                          <span key={lbl}>{lbl}</span>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="py-5 text-center text-xs text-agri-800/70">
                      {t('hero.hourlyUnavailable')}
                    </p>
                  )}
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-agri-800/80">
                    {selectedFarm
                      ? `${cropLabel} · ${stageLabel}`
                      : t('hero.registerPrompt')}
                  </span>
                  <Link
                    to="/dashboard"
                    className="shrink-0 font-bold text-[#4a6b1f] hover:text-agri-900 hover:underline"
                  >
                    {t('hero.fullForecast')}
                  </Link>
                </div>
              </>
            ) : loadingRisk ? (
              <div className="mt-4 rounded-xl bg-white/85 px-4 py-8 text-center ring-1 ring-cream-300/80">
                <p className="text-xs font-medium text-agri-800/70">{t('hero.loadingCurve')}</p>
              </div>
            ) : (
              <div className="mt-4 space-y-4 rounded-xl bg-white/85 p-5 text-center ring-1 ring-cream-300/80">
                <p className="text-sm font-medium leading-relaxed text-agri-900">
                  {t('hero.emptyOutlook')}
                </p>
                <Link
                  to="/register"
                  className="fg-btn inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-[#4a6b1f] px-5 py-2 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#3c5818]"
                >
                  <ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" />
                  <span>{t('hero.primaryCta')}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
}
