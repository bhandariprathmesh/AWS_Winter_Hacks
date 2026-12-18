import { useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  Bell,
  CloudSun,
  Home,
  LayoutDashboard,
  MapPin,
  ShieldCheck,
  Sprout,
  X,
} from 'lucide-react';
import FrostGuardLogo from '../assets/FrostGuardLogo';
import { useFarms } from '../hooks/useFarms';

export const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/weather', label: 'Weather Analytics', icon: CloudSun },
  { to: '/register', label: 'Register Farm', icon: MapPin },
  { to: '/alerts', label: 'Alerts', icon: Bell },
];

export default function Sidebar({ mobileOpen, onCloseMobile }) {
  const { selectedFarm } = useFarms();

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const navLinkClass = ({ isActive }) =>
    `group flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13.5px] font-medium transition-colors ${
      isActive
        ? 'bg-[#244D36] text-white shadow-subtle'
        : 'text-[#1C2B22] hover:bg-[#EAF4F7] hover:text-[#244D36]'
    }`;

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white px-3.5 py-4">
      <div className="space-y-5">
        <div className="flex items-center justify-between px-1">
          <Link
            to="/"
            onClick={onCloseMobile}
            className="rounded-lg p-0.5"
            aria-label="Frost Guard Home"
          >
            <FrostGuardLogo size={32} />
          </Link>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D5E4DA] text-[#244D36] hover:bg-[#EAF4F7] lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Workspace Navigation">
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onCloseMobile}
                    className={navLinkClass}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Active Farm Summary */}
        <div className="rounded-xl border border-[#D5E4DA] bg-[#F5F9F5] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#244D36]">
            <Sprout className="h-3.5 w-3.5 text-[#6B9B58]" aria-hidden="true" />
            <span>Selected Farm</span>
          </div>
          {selectedFarm ? (
            <div className="mt-1.5 space-y-0.5">
              <p className="truncate text-[13px] font-semibold text-[#1C2B22]">
                {selectedFarm.name}
              </p>
              <p className="text-[12px] capitalize text-[#244D36]/80">
                {selectedFarm.crop} · {(selectedFarm.stage || '').replace('_', ' ')}
              </p>
              <Link
                to="/dashboard"
                onClick={onCloseMobile}
                className="inline-block pt-1 text-[12px] font-medium text-[#244D36] hover:underline"
              >
                View frost risk →
              </Link>
            </div>
          ) : (
            <p className="mt-1.5 text-[12px] text-[#244D36]/75">
              Register your plot to begin monitoring.
            </p>
          )}
        </div>
      </div>

      {/* Farmer Overnight Tip */}
      <div className="border-t border-[#D5E4DA] pt-3.5">
        <div className="rounded-xl border border-[#B9DDEB] bg-[#EAF4F7] p-3">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#244D36]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#6B9B58]" aria-hidden="true" />
            <span>Evening Check</span>
          </div>
          <p className="mt-1 text-[11.5px] leading-snug text-[#1C2B22]/75">
            Review overnight temperatures before 8:00 PM to prepare drip lines or covers.
          </p>
          <Link
            to="/alerts"
            onClick={onCloseMobile}
            className="mt-2 inline-flex w-full items-center justify-center rounded-full bg-[#4A6B1F] px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#3C5818]"
          >
            View Alerts
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:flex lg:w-60 lg:flex-col lg:border-r lg:border-[#D5E4DA]">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-[#1C2B22]/35 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-64 max-w-[85vw] flex-col border-r border-[#D5E4DA] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
