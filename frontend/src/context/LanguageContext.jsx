import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import en from '../locales/en.json';
import hi from '../locales/hi.json';
import mr from '../locales/mr.json';

const STORAGE_KEY = 'fg-lang';
const RESOURCES = { en, hi, mr };

export const SUPPORTED_LANGUAGES = [
  { code: 'en', shortCode: 'EN', label: 'English', intl: 'en-IN' },
  { code: 'hi', shortCode: 'हिं', label: 'हिन्दी', intl: 'hi-IN' },
  { code: 'mr', shortCode: 'मरा', label: 'मराठी', intl: 'mr-IN' },
];

function detectInitialLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && RESOURCES[saved]) return saved;
  } catch {
    // Ignore storage access errors
  }

  if (typeof navigator !== 'undefined') {
    const candidates = Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language];
    for (const raw of candidates) {
      const lower = String(raw || '').toLowerCase();
      if (lower.startsWith('mr')) return 'mr';
      if (lower.startsWith('hi')) return 'hi';
      if (lower.startsWith('en')) return 'en';
    }
  }
  return 'en';
}

function resolveKey(obj, path) {
  const parts = String(path || '').split('.');
  let cur = obj;
  for (const part of parts) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = cur[part];
  }
  return cur;
}

function interpolate(value, vars) {
  if (typeof value !== 'string' || !vars) return value;
  return value.replace(/\{\{(\w+)\}\}/g, (_, key) =>
    vars[key] !== undefined ? String(vars[key]) : ''
  );
}

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(detectInitialLang);

  const setLang = useCallback((nextLang) => {
    if (!RESOURCES[nextLang]) return;
    setLangState(nextLang);
    try {
      localStorage.setItem(STORAGE_KEY, nextLang);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const currentMeta = useMemo(
    () => SUPPORTED_LANGUAGES.find((item) => item.code === lang) || SUPPORTED_LANGUAGES[0],
    [lang]
  );

  const t = useCallback(
    (key, vars) => {
      const activeDict = RESOURCES[lang] || en;
      const found = resolveKey(activeDict, key);
      const fallback = found !== undefined ? found : resolveKey(en, key);
      if (fallback === undefined) return key;
      return interpolate(fallback, vars);
    },
    [lang]
  );

  const formatDateTime = useCallback(
    (iso, options) => {
      if (!iso) return '';
      const date = new Date(iso);
      if (Number.isNaN(date.getTime())) return iso;
      return new Intl.DateTimeFormat(currentMeta.intl, options).format(date);
    },
    [currentMeta.intl]
  );

  const value = useMemo(
    () => ({
      lang,
      setLang,
      t,
      currentMeta,
      languages: SUPPORTED_LANGUAGES,
      formatDateTime,
    }),
    [lang, setLang, t, currentMeta, formatDateTime]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
