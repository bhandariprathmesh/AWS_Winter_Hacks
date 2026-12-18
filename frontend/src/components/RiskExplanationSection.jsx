import { useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  ShieldCheck,
  Square,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useFarms } from '../hooks/useFarms';

function getReasonFactorKey(text = '') {
  const lower = text.toLowerCase();
  if (lower.includes('dew')) return 'reasons.factorDew';
  if (lower.includes('wind') || lower.includes('sky') || lower.includes('radiative')) {
    return 'reasons.factorWind';
  }
  if (lower.includes('valley') || lower.includes('pool')) return 'reasons.factorValley';
  return 'reasons.factorTemp';
}

export default function RiskExplanationSection({
  farmId = '',
  reasons = [],
  advice = [],
  simulated = false,
}) {
  const { checkedActions, toggleActionItem, resetActionItems } = useFarms();
  const { t } = useLanguage();
  const [expandedReason, setExpandedReason] = useState(0);

  const completedCount = advice.filter((_, idx) => checkedActions[idx]).length;

  return (
    <section aria-labelledby="why-alert-heading" className="grid gap-6 lg:grid-cols-2">
      {/* Why This Alert? */}
      <div className="rounded-2xl border border-cream-300/80 bg-white p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="why-alert-heading"
            className="flex items-center gap-2 text-xl font-bold tracking-tight text-agri-900"
          >
            <AlertTriangle className="h-5 w-5 text-[#4A6B1F]" aria-hidden="true" />
            <span>{t('reasons.whyTitle')}</span>
          </h2>
          {simulated && (
            <span className="rounded-full border border-sage-300 bg-sage-100 px-2.5 py-0.5 text-[11px] font-semibold text-agri-800">
              {t('reasons.practiceBadge')}
            </span>
          )}
        </div>
        <p className="mt-1 text-[13px] text-agri-800/75">{t('reasons.whySubtitle')}</p>

        {reasons.length === 0 ? (
          <p className="mt-4 rounded-xl bg-cream-50 p-4 text-[13px] text-agri-900">
            {t('reasons.noReasons')}
          </p>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {reasons.map((reason, idx) => {
              const isOpen = expandedReason === idx;
              return (
                <li
                  key={idx}
                  className="overflow-hidden rounded-xl border border-cream-300/80 bg-cream-50"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setExpandedReason(isOpen ? -1 : idx)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-sage-50"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#4A6B1F] text-[11px] font-bold text-white">
                        {idx + 1}
                      </span>
                      <span className="text-[13.5px] font-semibold text-agri-900">
                        {t(getReasonFactorKey(reason))}
                      </span>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-agri-800/70" aria-hidden="true" />
                    ) : (
                      <ChevronDown
                        className="h-4 w-4 shrink-0 text-agri-800/70"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                  {isOpen && (
                    <div className="border-t border-cream-300/80 bg-white px-4 py-3 text-[13.5px] leading-relaxed text-agri-900/90">
                      {reason}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Crop Protection Recommendations */}
      <div className="rounded-2xl border border-cream-300/80 bg-white p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight text-agri-900">
            <ShieldCheck className="h-5 w-5 text-[#4A6B1F]" aria-hidden="true" />
            <span>{t('reasons.stepsTitle')}</span>
          </h2>
          <div className="flex items-center gap-2">
            {advice.length > 0 && (
              <span className="rounded-full bg-sage-100 px-3 py-0.5 text-[12px] font-semibold text-agri-800">
                {t('reasons.completed', { done: completedCount, total: advice.length })}
              </span>
            )}
            {completedCount > 0 && (
              <button
                type="button"
                onClick={() => resetActionItems(farmId)}
                aria-label={t('reasons.resetAria')}
                className="inline-flex items-center gap-1 rounded-full border border-cream-300 bg-white px-2.5 py-0.5 text-[11.5px] font-semibold text-agri-900 hover:bg-sage-50"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>{t('reasons.reset')}</span>
              </button>
            )}
          </div>
        </div>
        <p className="mt-1 text-[13px] text-agri-800/75">{t('reasons.stepsSubtitle')}</p>

        {advice.length === 0 ? (
          <p className="mt-4 rounded-xl bg-cream-50 p-4 text-[13px] text-agri-900">
            {t('reasons.noAdvice')}
          </p>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {advice.map((step, idx) => {
              const done = Boolean(checkedActions[idx]);
              return (
                <li key={idx}>
                  <button
                    type="button"
                    aria-pressed={done}
                    onClick={() => toggleActionItem(farmId, idx)}
                    className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left text-[13.5px] leading-snug transition-colors ${
                      done
                        ? 'border-sage-300 bg-sage-100 text-agri-900'
                        : 'border-cream-300/80 bg-cream-50 text-agri-900 hover:border-sage-300 hover:bg-sage-50'
                    }`}
                  >
                    {done ? (
                      <CheckSquare
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#4A6B1F]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Square
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#4A6B1F]/70"
                        aria-hidden="true"
                      />
                    )}
                    <span className={done ? 'line-through opacity-75' : ''}>{step}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
