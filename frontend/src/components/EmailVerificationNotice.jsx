import { AlertTriangle, CheckCircle2, X, XCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const VARIANT_STYLES = {
  created: {
    role: 'alert',
    container: 'border-amber-400 bg-amber-50 p-4 shadow-card sm:p-5',
    iconClass: 'text-amber-800',
    titleClass: 'text-amber-950',
    bodyClass: 'text-amber-950',
    buttonClass:
      'border-amber-300 bg-white text-amber-950 hover:bg-amber-100 focus-visible:outline-amber-700',
    Icon: AlertTriangle,
    titleKey: 'emailVerification.createdTitle',
    messageKey: 'emailVerification.createdMessage',
  },
  exists: {
    role: 'status',
    container: 'border-emerald-300 bg-emerald-50 p-3.5 shadow-subtle',
    iconClass: 'text-emerald-800',
    titleClass: 'text-emerald-950',
    bodyClass: 'text-emerald-900',
    buttonClass:
      'border-emerald-300 bg-white text-emerald-950 hover:bg-emerald-100 focus-visible:outline-emerald-700',
    Icon: CheckCircle2,
    titleKey: 'emailVerification.existsTitle',
    messageKey: 'emailVerification.existsMessage',
  },
  failed: {
    role: 'alert',
    container: 'border-red-300 bg-red-50 p-4 shadow-subtle',
    iconClass: 'text-red-800',
    titleClass: 'text-red-950',
    bodyClass: 'text-red-900',
    buttonClass:
      'border-red-300 bg-white text-red-950 hover:bg-red-100 focus-visible:outline-red-700',
    Icon: XCircle,
    titleKey: 'emailVerification.failedTitle',
    messageKey: 'emailVerification.failedMessage',
  },
};

export default function EmailVerificationNotice({ status, onDismiss }) {
  const { t } = useLanguage();
  const variant = VARIANT_STYLES[status];
  if (!variant) return null;

  const { Icon } = variant;

  return (
    <div
      role={variant.role}
      className={`rounded-2xl border ${variant.container}`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${variant.iconClass}`} aria-hidden="true" />
          <div className="min-w-0 space-y-1">
            <p className={`text-[14.5px] font-bold leading-snug ${variant.titleClass}`}>
              {t(variant.titleKey)}
            </p>
            <p className={`text-[13.5px] leading-relaxed ${variant.bodyClass}`}>
              {t(variant.messageKey)}
            </p>
          </div>
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className={`inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 self-start rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors ${variant.buttonClass}`}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('emailVerification.dismiss')}</span>
          </button>
        )}
      </div>
    </div>
  );
}
