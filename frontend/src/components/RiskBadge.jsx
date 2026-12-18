import { useLanguage } from '../context/LanguageContext';

const RISK_STYLES = {
  LOW: {
    bg: 'bg-sage-100',
    border: 'border-sage-300',
    text: 'text-agri-800',
    dot: 'bg-[#4A6B1F]',
    hex: '#4A6B1F',
    key: 'risk.lowBadge',
  },
  MODERATE: {
    bg: 'bg-amber-50',
    border: 'border-amber-300',
    text: 'text-amber-900',
    dot: 'bg-amber-500',
    hex: '#D97706',
    key: 'risk.moderateBadge',
  },
  HIGH: {
    bg: 'bg-orange-50',
    border: 'border-orange-300',
    text: 'text-orange-900',
    dot: 'bg-orange-500',
    hex: '#EA580C',
    key: 'risk.highBadge',
  },
  CRITICAL: {
    bg: 'bg-red-50',
    border: 'border-red-300',
    text: 'text-red-800',
    dot: 'bg-red-600',
    hex: '#DC2626',
    key: 'risk.criticalBadge',
  },
};

export function getRiskStyle(level) {
  const normalized = String(level || 'LOW').toUpperCase();
  return RISK_STYLES[normalized] || RISK_STYLES.LOW;
}

export default function RiskBadge({ level = 'LOW', size = 'md' }) {
  const { t } = useLanguage();
  const style = getRiskStyle(level);
  const sizeClass =
    size === 'lg'
      ? 'px-3.5 py-1.5 text-xs font-bold'
      : 'px-2.5 py-0.5 text-xs font-semibold';

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border ${style.bg} ${style.border} ${style.text} ${sizeClass}`}
    >
      <span className={`h-2 w-2 rounded-full ${style.dot}`} aria-hidden="true" />
      <span>{t(style.key)}</span>
    </span>
  );
}
