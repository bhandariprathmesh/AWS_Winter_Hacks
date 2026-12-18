import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CloudSun,
  MapPin,
  ShieldCheck,
  ThermometerSnowflake,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

const STEP_ICONS = [MapPin, CloudSun, ThermometerSnowflake, ShieldCheck];
const CROPS_KEYS = [
  { key: 'grape', image: '/images/crops/grapes.jpg' },
  { key: 'onion', image: '/images/crops/onion.jpg' },
  { key: 'tomato', image: '/images/crops/tomato.jpg' },
];

export default function CropsSection() {
  const { t } = useLanguage();
  const steps = t('cropsSection.steps');

  return (
    <section
      aria-labelledby="crops-heading"
      className="mx-auto mt-14 max-w-6xl space-y-12 px-4 sm:px-6"
    >
      <div className="rounded-3xl border border-cream-300/80 bg-white/95 p-6 shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#4a6b1f]">
              {t('cropsSection.eyebrow')}
            </p>
            <h2
              id="crops-heading"
              className="mt-1 text-2xl font-extrabold tracking-tight text-agri-900"
            >
              {t('cropsSection.heading')}
            </h2>
            <p className="mt-1 text-sm text-agri-800/80">
              {t('cropsSection.subtitle')}
            </p>
          </div>
          <Link
            to="/register"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#4a6b1f] hover:text-agri-900 hover:underline"
          >
            <span>{t('cropsSection.registerLink')}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {CROPS_KEYS.map(({ key, image }) => (
            <article
              key={key}
              className="group flex flex-col overflow-hidden rounded-2xl border border-sage-200 bg-cream-50 shadow-sm transition-shadow duration-300 hover:shadow-[0_16px_36px_-12px_rgba(29,44,18,0.18)]"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-sage-50">
                <img
                  src={image}
                  alt={t(`crops.${key}.imgAlt`)}
                  loading="lazy"
                  width={1200}
                  height={750}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
                <span className="absolute bottom-3 left-3 rounded-full border border-sage-200 bg-cream-50/95 px-3 py-1 text-[11.5px] font-bold text-agri-900 shadow-sm">
                  {t(`crops.${key}.threshold`)}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <h3 className="text-lg font-extrabold text-agri-900">
                    {t(`crops.${key}.name`)}
                  </h3>
                  <p className="mt-1 text-xs font-semibold text-agri-800/80">
                    {t('cropsSection.sensitiveStage')} {t(`crops.${key}.stageFocus`)}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-agri-800/80">
                    {t(`crops.${key}.protection`)}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* 4-Step Workflow */}
      <div id="how-it-works" className="space-y-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#4a6b1f]">
            {t('cropsSection.howEyebrow')}
          </p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-agri-900">
            {t('cropsSection.howHeading')}
          </h2>
        </div>

        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.isArray(steps) &&
            steps.map((item, idx) => {
              const Icon = STEP_ICONS[idx] || MapPin;
              const num = `0${idx + 1}`;
              return (
                <li
                  key={num}
                  className="flex flex-col rounded-2xl border border-cream-300/80 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sage-100 text-[#4a6b1f]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-extrabold text-[#4a6b1f]">{num}</span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-agri-900">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-agri-800/80">{item.desc}</p>
                </li>
              );
            })}
        </ol>
      </div>
    </section>
  );
}
