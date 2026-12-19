import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Check, ChevronDown, Globe, LogIn, LogOut, Menu, ShieldCheck, User, X } from 'lucide-react';
import FrostGuardLogo from '../assets/FrostGuardLogo';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const NAV_LINKS = [
  { to: '/', key: 'nav.home', end: true },
  { to: '/dashboard', key: 'nav.dashboard' },
  { to: '/weather', key: 'nav.weatherForecast' },
  { to: '/register', key: 'nav.registerFarm' },
  { to: '/alerts', key: 'nav.alerts' },
];

export default function Navbar() {
  const headerRef = useRef(null);
  const langMenuRef = useRef(null);
  const langBtnRef = useRef(null);
  const mobileMenuBtnRef = useRef(null);
  const navigate = useNavigate();

  const [langOpen, setLangOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const { user, isAuthenticated, signOut } = useAuth();
  const { lang, setLang, t, currentMeta, languages } = useLanguage();

  const shortEmail = user?.email || user?.username || '';

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    closeMobileMenu();
    try {
      await signOut();
      navigate('/login', { replace: true, state: { signedOut: true } });
    } finally {
      setSigningOut(false);
    }
  };

  useEffect(() => {
    if (!langOpen) return undefined;
    const handleOutside = (event) => {
      if (langMenuRef.current && !langMenuRef.current.contains(event.target)) {
        setLangOpen(false);
      }
    };
    const handleEsc = (event) => {
      if (event.key === 'Escape') {
        setLangOpen(false);
        langBtnRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [langOpen]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const handleOutside = (event) => {
      if (headerRef.current && !headerRef.current.contains(event.target)) {
        setMobileOpen(false);
      }
    };
    const handleEsc = (event) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        mobileMenuBtnRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [mobileOpen]);

  const closeMobileMenu = () => setMobileOpen(false);

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-30 border-b border-cream-300/70 bg-cream-50/85 shadow-[0_4px_20px_-6px_rgba(29,44,18,0.10)] backdrop-blur-md"
    >
      <a
        href="#main-content"
        className="visually-hidden fixed left-3 top-3 z-50 rounded-md bg-agri-800 px-4 py-2 text-[13px] font-semibold text-white"
      >
        {t('nav.skipToContent')}
      </a>

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6 xl:gap-4">
        {/* Brand */}
        <Link
          to="/"
          onClick={closeMobileMenu}
          className="shrink-0 rounded-lg p-0.5"
          aria-label={`Frost Guard ${t('nav.home')}`}
        >
          <FrostGuardLogo size={36} compact />
        </Link>

        {/* Desktop Centered Inline Links (width >= 1024px) */}
        <nav className="hidden min-w-0 items-center justify-center lg:flex" aria-label="Primary">
          <ul className="flex items-center gap-0.5 xl:gap-1.5">
            {NAV_LINKS.map((item) => (
              <li key={item.to} className="shrink-0">
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `relative inline-flex min-h-[40px] items-center whitespace-nowrap rounded-lg px-2 py-2 text-[13px] transition-colors xl:px-3 xl:text-[13.5px] ${
                      isActive
                        ? 'font-semibold text-[#4A6B1F] after:absolute after:bottom-1 after:left-1/2 after:h-[2.5px] after:w-5 after:-translate-x-1/2 after:rounded-full after:bg-[#4A6B1F]'
                        : 'font-medium text-agri-800/85 hover:bg-sage-50 hover:text-agri-900'
                    }`
                  }
                >
                  {t(item.key)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        {/* Desktop Right Actions: Language -> Login / Email+Logout -> Protect My Farm */}
        <div className="hidden shrink-0 items-center gap-1.5 lg:flex xl:gap-2">
          <div ref={langMenuRef} className="relative">
            <button
              ref={langBtnRef}
              type="button"
              onClick={() => setLangOpen((v) => !v)}
              aria-label={t('nav.changeLanguage')}
              aria-expanded={langOpen}
              aria-haspopup="menu"
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full border border-cream-300 bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-agri-900 shadow-sm transition-colors hover:bg-white xl:px-3"
            >
              <Globe className="h-3.5 w-3.5 text-[#4A6B1F]" aria-hidden="true" />
              <span>{currentMeta.shortCode}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-agri-800/70 transition-transform ${
                  langOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {langOpen && (
              <div
                role="menu"
                aria-label={t('nav.changeLanguage')}
                className="absolute right-0 top-full z-40 mt-2 w-40 rounded-2xl border border-sage-200 bg-cream-50 p-1.5 shadow-lg"
              >
                {languages.map((item) => {
                  const active = item.code === lang;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => {
                        setLang(item.code);
                        setLangOpen(false);
                        langBtnRef.current?.focus();
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-sage-100 text-agri-900'
                          : 'text-agri-800 hover:bg-sage-50'
                      }`}
                    >
                      <span>{item.label}</span>
                      {active && <Check className="h-3.5 w-3.5 text-[#4A6B1F]" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {isAuthenticated ? (
            <div className="inline-flex items-center gap-1.5">
              <span
                title={shortEmail}
                className="inline-flex max-w-[115px] items-center gap-1.5 rounded-full border border-sage-200 bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-agri-900 xl:max-w-[155px] xl:px-3"
              >
                <User className="h-3.5 w-3.5 shrink-0 text-[#4A6B1F]" aria-hidden="true" />
                <span className="truncate">{shortEmail}</span>
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full border border-sage-300 bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-agri-900 shadow-sm transition-colors hover:bg-sage-50 disabled:cursor-not-allowed disabled:opacity-60 xl:px-3"
              >
                <LogOut className="h-3.5 w-3.5 text-[#4A6B1F]" aria-hidden="true" />
                <span>{t('nav.logout')}</span>
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full border border-sage-300 bg-white/95 px-3 py-1.5 text-xs font-semibold text-agri-900 shadow-sm transition-colors hover:bg-sage-50"
            >
              <LogIn className="h-3.5 w-3.5 text-[#4A6B1F]" aria-hidden="true" />
              <span>{t('nav.login')}</span>
            </Link>
          )}

          <Link
            to="/register"
            className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#4A6B1F] px-3.5 py-2 text-[13px] font-bold text-white shadow-sm transition-colors hover:bg-[#3C5818] xl:px-4"
          >
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('nav.protectMyFarm')}</span>
          </Link>
        </div>

        {/* Tablet & Mobile Hamburger Button (< 1024px) */}
        <button
          ref={mobileMenuBtnRef}
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={t('nav.menu')}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-drawer"
          className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-full border border-sage-300 bg-white/95 p-2 text-agri-900 shadow-sm transition-colors hover:bg-sage-50 lg:hidden"
        >
          {mobileOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Tablet & Mobile Dropdown Drawer (< 1024px) */}
      {mobileOpen && (
        <div
          id="mobile-nav-drawer"
          className="border-t border-cream-300/80 bg-cream-50/98 px-4 pb-5 pt-3 shadow-lg backdrop-blur-md lg:hidden"
        >
          <nav aria-label="Mobile Navigation">
            <ul className="space-y-1">
              {NAV_LINKS.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={closeMobileMenu}
                    className={({ isActive }) =>
                      `flex min-h-[44px] items-center justify-between rounded-xl px-3.5 py-2 text-sm transition-colors ${
                        isActive
                          ? 'bg-sage-100 font-semibold text-[#4A6B1F]'
                          : 'font-medium text-agri-900 hover:bg-sage-50'
                      }`
                    }
                  >
                    <span>{t(item.key)}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="mt-3 border-t border-cream-300/80 pt-3">
            <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-agri-800/70">
              {t('nav.changeLanguage')}
            </p>
            <div
              className="mt-2 grid grid-cols-3 gap-2"
              role="group"
              aria-label={t('nav.changeLanguage')}
            >
              {languages.map((item) => {
                const active = item.code === lang;
                return (
                  <button
                    key={item.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setLang(item.code);
                      closeMobileMenu();
                    }}
                    className={`min-h-[40px] rounded-xl border px-2 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[#4A6B1F] bg-[#4A6B1F] text-white'
                        : 'border-cream-300 bg-white text-agri-900 hover:bg-sage-50'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-3 space-y-2 border-t border-cream-300/80 pt-3">
            {isAuthenticated ? (
              <>
                <div
                  className="flex items-center gap-2 rounded-xl border border-sage-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-agri-900"
                  title={shortEmail}
                >
                  <User className="h-4 w-4 shrink-0 text-[#4A6B1F]" aria-hidden="true" />
                  <span className="truncate">{shortEmail}</span>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-sage-300 bg-white px-4 py-2 text-sm font-semibold text-agri-900 hover:bg-sage-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <LogOut className="h-4 w-4 text-[#4A6B1F]" aria-hidden="true" />
                  <span>{t('nav.logout')}</span>
                </button>
              </>
            ) : (
              <Link
                to="/login"
                onClick={closeMobileMenu}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-sage-300 bg-white px-4 py-2 text-sm font-semibold text-agri-900 hover:bg-sage-50"
              >
                <LogIn className="h-4 w-4 text-[#4A6B1F]" aria-hidden="true" />
                <span>{t('nav.login')}</span>
              </Link>
            )}

            <Link
              to="/register"
              onClick={closeMobileMenu}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#4A6B1F] px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-[#3C5818]"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>{t('nav.protectMyFarm')}</span>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
