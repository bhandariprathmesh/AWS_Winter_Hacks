import { useLanguage } from '../context/LanguageContext';

export default function FrostGuardLogo({
  size = 36,
  compact = false,
  subtitle,
}) {
  const { t } = useLanguage();
  const displaySubtitle = subtitle || t('nav.subtitle');

  return (
    <span className="inline-flex items-center gap-2.5">
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle cx="24" cy="24" r="22" fill="#E6EED6" stroke="#537329" strokeWidth="1.5" />
        <path
          d="M11 32C15 26 22 23 36 22C34 31 27 38 18 39C14 39.5 11.5 36.5 11 32Z"
          fill="#537329"
        />
        <path
          d="M24 9C19 14 18 21 21 27C23 31 26 33 28 34C29 31 30 24 27 17C26 14 25 11 24 9Z"
          fill="#648536"
        />
        <path
          d="M15 34C20 29 26 26 33 24"
          stroke="#F7F5EE"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      <span className="flex flex-col leading-tight">
        <span className="text-[17px] font-extrabold tracking-tight text-agri-900">
          Frost Guard
        </span>
        {!compact && (
          <span className="text-[11px] font-medium text-agri-700">
            {displaySubtitle}
          </span>
        )}
      </span>
    </span>
  );
}
