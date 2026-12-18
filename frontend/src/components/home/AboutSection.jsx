import frostLeafImg from '../../assets/frost-dew-crops.jpg';
import { useLanguage } from '../../context/LanguageContext';

const CHIP_KEYS = [
  'about.chips.smartProtection',
  'about.chips.realTimeWeather',
  'about.chips.cropSpecificAlerts',
  'about.chips.higherYield',
];

export default function AboutSection() {
  const { t } = useLanguage();
  return (
    <section aria-labelledby="about-frost-guard-heading" className="mx-auto mt-14 max-w-6xl px-4 sm:px-6">
      <div className="grid items-start gap-6 rounded-3xl border border-cream-300/80 bg-cream-50/90 p-6 shadow-sm sm:p-10 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-sage-200 bg-sage-100 px-3.5 py-1.5 text-xs font-bold tracking-wide text-agri-800">
            <span className="h-2 w-2 rounded-full bg-[#4a6b1f]" aria-hidden="true" />
            <span>{t('about.pill')}</span>
          </span>
        </div>

        <div className="space-y-6 lg:col-span-9">
          <h2
            id="about-frost-guard-heading"
            className="text-[clamp(1.55rem,1.15rem+1.7vw,2.55rem)] font-bold leading-[1.28] tracking-tight text-agri-900"
          >
            {t('about.headingPart1')}{' '}
            <img
              src={frostLeafImg}
              alt={t('about.leafAlt')}
              loading="lazy"
              width={120}
              height={64}
              className="mx-1 inline-block h-[0.95em] w-[1.8em] -translate-y-[0.06em] rounded-full object-cover align-middle ring-2 ring-sage-200 shadow-sm"
            />{' '}
            {t('about.headingPart2')}{' '}
            <img
              src="/images/crops/onion.jpg"
              alt={t('about.onionAlt')}
              loading="lazy"
              width={120}
              height={64}
              className="mx-1 inline-block h-[0.95em] w-[1.8em] -translate-y-[0.06em] rounded-full object-cover align-middle ring-2 ring-sage-200 shadow-sm"
            />{' '}
            {t('about.headingPart3')}
          </h2>

          <ul className="flex flex-wrap items-center gap-2.5">
            {CHIP_KEYS.map((key) => (
              <li
                key={key}
                className="rounded-full border border-sage-200 bg-sage-50 px-4 py-1.5 text-xs font-semibold text-agri-800 sm:text-sm"
              >
                {t(key)}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
