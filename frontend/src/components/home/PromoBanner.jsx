import { Link } from 'react-router-dom';
import { ArrowRight, Sprout } from 'lucide-react';
import farmerImg from '../../assets/images/farmer-inspecting-crops.jpg';
import freshOnionsImg from '../../assets/images/fresh-red-onions.jpg';
import { useLanguage } from '../../context/LanguageContext';

export default function PromoBanner() {
  const { t } = useLanguage();
  return (
    <section
      aria-labelledby="farmer-promo-heading"
      className="mx-auto mt-14 max-w-6xl px-4 sm:px-6"
    >
      <div className="relative overflow-hidden rounded-3xl border border-sage-200 bg-sage-100 shadow-[0_16px_40px_-16px_rgba(29,44,18,0.18)]">
        <div className="grid items-center lg:grid-cols-12">
          <div className="relative h-64 sm:h-80 lg:col-span-5 lg:h-full lg:min-h-[300px]">
            <img
              src={farmerImg}
              alt={t('promo.farmerAlt')}
              width={1152}
              height={864}
              loading="lazy"
              className="h-full w-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 hidden bg-gradient-to-r from-transparent via-transparent to-sage-100 lg:block"
            />
          </div>

          <div className="relative px-6 py-8 sm:px-10 sm:py-10 lg:col-span-7 lg:pr-44">
            <div className="relative z-10 max-w-lg space-y-4">
              <div className="inline-flex items-center gap-2 text-sm font-bold text-[#4a6b1f]">
                <Sprout className="h-[18px] w-[18px]" aria-hidden="true" />
                <span>{t('promo.eyebrow')}</span>
              </div>

              <h2
                id="farmer-promo-heading"
                className="text-2xl font-extrabold tracking-tight text-agri-900 sm:text-3xl"
              >
                {t('promo.heading')}
              </h2>

              <p className="text-base leading-relaxed text-agri-900/80">
                {t('promo.subtitle')}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/register"
                  className="fg-btn inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#4a6b1f] px-6 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#3c5818]"
                >
                  <span>{t('promo.primaryCta')}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/alerts"
                  className="fg-btn inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-agri-700/30 bg-white/85 px-5 py-2.5 text-sm font-semibold text-agri-900 transition-colors hover:bg-white"
                >
                  <span>{t('promo.secondaryCta')}</span>
                </Link>
              </div>
            </div>

            <img
              src={freshOnionsImg}
              alt={t('promo.onionsAlt')}
              width={1024}
              height={1024}
              loading="lazy"
              className="pointer-events-none absolute -bottom-4 right-2 hidden h-44 w-44 rounded-full object-contain mix-blend-multiply [mask-image:radial-gradient(circle_at_center,black_58%,transparent_84%)] lg:block"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
