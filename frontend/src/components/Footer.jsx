import FrostGuardLogo from '../assets/FrostGuardLogo';
import { useLanguage } from '../context/LanguageContext';

export default function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="mt-auto border-t border-cream-300 bg-cream-50">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-center sm:px-6 md:flex-row md:text-left">
        <FrostGuardLogo size={32} subtitle={t('footer.tagline')} />

        <div className="space-y-0.5 md:text-right">
          <p className="text-xs font-medium text-agri-800/85">
            {t('footer.copyright')}
          </p>
          <p className="text-[11px] text-agri-800/65">
            {t('footer.attribution')}
          </p>
        </div>
      </div>
    </footer>
  );
}
