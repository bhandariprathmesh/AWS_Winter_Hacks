import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Clock,
  CloudSun,
  Languages,
  Mountain,
  ShieldCheck,
  Sprout,
} from 'lucide-react';
import Reveal from './Reveal';

const LANG_SNIPPETS = {
  mr: {
    label: 'मराठी',
    text: 'द्राक्ष बागेसाठी पहाटे २ ते ५ दरम्यान तापमान ३°C पर्यंत घसरण्याची शक्यता आहे. पहाटे १:३० वाजता ठिबक सिंचन सुरू ठेवा.',
  },
  hi: {
    label: 'हिन्दी',
    text: 'अंगूर की फसल के लिए रात 2 से सुबह 5 बजे के बीच तापमान 3°C तक गिर सकता है। रात 1:30 बजे ड्रिप सिंचाई चलाएं।',
  },
  en: {
    label: 'English',
    text: 'Temperature near your grape plot may dip to 3°C between 2:00 AM and 5:00 AM. Run drip irrigation briefly at 1:30 AM.',
  },
};

const HOUR_WINDOW_SAMPLE = [
  { hour: '00:00', temp: '5.6°', risk: 'moderate' },
  { hour: '01:00', temp: '4.5°', risk: 'moderate' },
  { hour: '02:00', temp: '3.6°', risk: 'high' },
  { hour: '03:00', temp: '3.1°', risk: 'high' },
  { hour: '04:00', temp: '3.0°', risk: 'high' },
  { hour: '05:00', temp: '3.4°', risk: 'high' },
  { hour: '06:00', temp: '4.8°', risk: 'moderate' },
];

const SMART_PROTECTION_ITEMS = [
  {
    icon: Sprout,
    title: 'Farm-specific frost monitoring',
    desc: 'Tailored to your field pin, crop variety, growth stage, and irrigation setup.',
  },
  {
    icon: CloudSun,
    title: 'Crop-specific recommendations',
    desc: 'Clear, timed field actions so farmers protect blossoms before sunrise.',
  },
  {
    icon: Bell,
    title: 'Weather alerts',
    desc: 'Actionable warnings and alert history organized for every registered plot.',
  },
  {
    icon: ShieldCheck,
    title: 'Plain-language risk reasons',
    desc: 'Understand when calm winds, clear skies, or dew point drops trigger frost.',
  },
];

export default function LandingFeaturesShowcase({ valleyScore = 78 }) {
  const [activeLang, setActiveLang] = useState('mr');

  return (
    <section
      id="smart-features"
      aria-labelledby="smart-features-heading"
      className="relative border-y border-[#E5EBDD] bg-[#FAF6EA]/75 py-16 sm:py-20"
    >
      <div className="relative z-10 mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
        <Reveal>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#8C9B65]">
                Smart Farm Protection
              </p>
              <h2
                id="smart-features-heading"
                className="mt-2 text-[32px] font-extrabold leading-tight tracking-tight text-agri-900 sm:text-[38px]"
              >
                Built Around How Frost Forms on Your Land.
              </h2>
            </div>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 text-[14px] font-semibold text-[#393D32] underline decoration-[#8C9B65] decoration-2 underline-offset-4 transition-colors hover:text-[#D98B69]"
            >
              <span>Open Farm Dashboard</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </Reveal>

        {/* Spotlight Pair: Valley Score & Hourly Risk Window */}
        <div className="grid gap-6 lg:grid-cols-12">
          <Reveal className="lg:col-span-5">
            <div className="flex h-full flex-col justify-between rounded-[24px] border border-[#DCE5DD] bg-gradient-to-br from-[#F2F5F3] via-[#FFFDF7] to-[#E5EBDD]/65 p-7 text-[#393D32] shadow-card">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#8C9B65]">
                    <Mountain className="h-4 w-4" aria-hidden="true" />
                    <span>Terrain Cooling Score</span>
                  </span>
                  <span className="rounded-full border border-[#DCE5DD] bg-[#FFFDF7] px-3 py-0.5 text-[11.5px] font-medium text-[#393D32]">
                    Frost Pocket Index
                  </span>
                </div>

                <h3 className="mt-4 text-[26px] font-bold leading-snug text-agri-900">
                  Valley Score
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#77796F]">
                  Cold air drains downward and settles in low fields. Valley Score shows how
                  strongly your plot collects cold air overnight.
                </p>
              </div>

              <div className="mt-6 rounded-2xl border border-[#E5EBDD] bg-[#FAF6EA]/90 p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[36px] font-extrabold leading-none text-agri-900">
                    {valleyScore}
                    <span className="font-sans text-[15px] text-[#77796F]"> / 100</span>
                  </span>
                  <span className="rounded-full bg-[#E7BC57]/30 px-2.5 py-0.5 text-[12px] font-semibold text-[#393D32]">
                    High Cold-Air Pooling
                  </span>
                </div>
                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#E5EBDD]">
                  <div
                    className="h-full rounded-full bg-[#8C9B65] transition-all duration-700"
                    style={{ width: `${Math.min(100, Math.max(0, valleyScore))}%` }}
                  />
                </div>
              </div>
            </div>
          </Reveal>

          <Reveal delayMs={90} className="lg:col-span-7">
            <div className="flex h-full flex-col justify-between rounded-[24px] border border-[#E5EBDD] bg-[#FFFDF7]/95 p-7 shadow-card">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#D98B69]">
                    <Clock className="h-4 w-4" aria-hidden="true" />
                    <span>Overnight Timeline</span>
                  </span>
                  <span className="rounded-full border border-[#DCE5DD] bg-[#F2F5F3] px-3 py-0.5 text-[11.5px] font-medium text-[#393D32]">
                    Peak Cold: 02:00 – 05:00
                  </span>
                </div>

                <h3 className="mt-3 text-[26px] font-bold leading-snug text-agri-900">
                  Hourly Risk Window
                </h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-[#77796F]">
                  See the exact hours when crop canopy temperatures dip below safe limits so
                  protection starts before freezing damage occurs.
                </p>
              </div>

              <div className="mt-6 grid grid-cols-4 gap-2 sm:grid-cols-7">
                {HOUR_WINDOW_SAMPLE.map((slot) => {
                  const isHigh = slot.risk === 'high';
                  return (
                    <div
                      key={slot.hour}
                      className={`rounded-xl border px-2 py-3 text-center transition-transform hover:-translate-y-0.5 ${
                        isHigh
                          ? 'border-[#D98B69] bg-[#D98B69]/12 text-[#393D32]'
                          : 'border-[#E5EBDD] bg-[#F2F5F3] text-[#393D32]'
                      }`}
                    >
                      <p className="text-[11px] font-semibold text-[#77796F]">{slot.hour}</p>
                      <p className="mt-1 text-[15px] font-bold text-[#393D32]">{slot.temp}</p>
                      <p
                        className={`mt-1 text-[10px] font-semibold uppercase ${
                          isHigh ? 'text-[#D98B69]' : 'text-[#8C9B65]'
                        }`}
                      >
                        {slot.risk}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </Reveal>
        </div>

        {/* Local Language Support + Feature Breakdown */}
        <div className="grid items-start gap-8 lg:grid-cols-12">
          <Reveal className="lg:col-span-5">
            <div className="rounded-[24px] border border-[#E5EBDD] bg-[#FFFDF7]/95 p-6 shadow-card">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-[#393D32]">
                <Languages className="h-4 w-4 text-[#8C9B65]" aria-hidden="true" />
                <span>Local Language Support</span>
              </div>
              <p className="mt-1.5 text-[13.5px] text-[#77796F]">
                Farmers can read warnings in Marathi, Hindi, or English with browser voice playback.
              </p>

              <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Sample alert language">
                {Object.entries(LANG_SNIPPETS).map(([code, item]) => (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={activeLang === code}
                    onClick={() => setActiveLang(code)}
                    className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors ${
                      activeLang === code
                        ? 'bg-[#8C9B65] text-[#FFFDF7]'
                        : 'border border-[#E5EBDD] bg-[#FAF6EA] text-[#393D32] hover:bg-[#E5EBDD]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <blockquote
                lang={activeLang}
                className="mt-4 rounded-xl border-l-4 border-[#8C9B65] bg-[#FAF6EA] p-4 text-[14px] leading-relaxed text-[#393D32]"
              >
                {LANG_SNIPPETS[activeLang].text}
              </blockquote>
            </div>
          </Reveal>

          <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:col-span-7">
            {SMART_PROTECTION_ITEMS.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <Reveal key={feat.title} delayMs={idx * 45}>
                  <div className="border-t border-[#E5EBDD] pt-4">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#E7BC57]/25 text-[#393D32]">
                        <Icon className="h-4 w-4 text-[#8C9B65]" aria-hidden="true" />
                      </span>
                      <h3 className="text-[17px] font-semibold text-[#393D32]">{feat.title}</h3>
                    </div>
                    <p className="mt-2 text-[14px] leading-relaxed text-[#77796F]">
                      {feat.desc}
                    </p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
