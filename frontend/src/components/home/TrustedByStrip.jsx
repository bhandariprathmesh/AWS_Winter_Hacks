import { useLanguage } from '../../context/LanguageContext';

const DATA_PARTNERS = ['Open-Meteo', 'OpenStreetMap', 'Leaflet', 'AWS'];

export default function TrustedByStrip() {
  const { t } = useLanguage();
  return (
    <section
      aria-label={t('trustedBy.title')}
      className="border-b border-cream-300/70 bg-cream-50/75 py-7"
    >
      <div className="mx-auto max-w-6xl px-4 text-center sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-agri-800/60">
          {t('trustedBy.title')}
        </p>

        <ul className="mt-4 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 sm:gap-x-12">
          {DATA_PARTNERS.map((name) => (
            <li
              key={name}
              className="inline-flex items-center gap-2 text-sm font-bold tracking-tight text-slate-500 sm:text-base"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-sage-300" aria-hidden="true" />
              <span>{name}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
