import { CloudSun, ShieldCheck, Sprout, Users } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

const ICONS = [Sprout, CloudSun, Users, ShieldCheck];

export default function FeatureHighlightBar() {
  const { t } = useLanguage();
  const items = t('highlights.items');

  return (
    <section aria-label="Key platform highlights" className="mx-auto mt-10 max-w-6xl px-4 sm:px-6">
      <div className="grid gap-4 rounded-2xl border border-cream-300/80 bg-cream-50 px-5 py-5 shadow-[0_14px_34px_-12px_rgba(29,44,18,0.12)] sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-cream-300">
        {Array.isArray(items) &&
          items.map((item, idx) => {
            const Icon = ICONS[idx] || Sprout;
            return (
              <div
                key={idx}
                className="flex items-center gap-3.5 lg:px-5 first:lg:pl-1 last:lg:pr-1"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sage-100 text-[#4a6b1f]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-agri-900">{item.title}</h2>
                  <p className="text-xs text-agri-800/75">{item.subtitle}</p>
                </div>
              </div>
            );
          })}
      </div>
    </section>
  );
}
