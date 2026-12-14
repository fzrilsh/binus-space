import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useBookings } from '../context/bookingsContext';
import {
  BrandMark,
  CalendarIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  DashboardIcon,
  RoomsIcon,
} from './Icons';

const SIDEBAR_STORAGE_KEY = 'binusspace_sidebar_collapsed';

function loadSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function Sidebar() {
  const [collapsed, setCollapsed] = useState<boolean>(loadSidebarCollapsed);
  const { upcomingCount } = useBookings();
  const location = useLocation();

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
    } catch {
      // Ignore storage errors
    }
  }, [collapsed]);

  const isDashboardActive = location.pathname === '/';
  const isRoomsActive =
    location.pathname === '/rooms' || location.pathname.startsWith('/rooms/');
  const isBookingsActive = location.pathname.startsWith('/my-bookings');

  return (
    <>
      {/* Desktop & Tablet sticky BINUSMAYA primary blue sidebar */}
      <aside
        aria-label="Primary navigation"
        className={`relative z-20 hidden shrink-0 flex-col bg-primary text-text-inverse transition-[width] duration-150 md:sticky md:top-0 md:flex md:h-screen ${
          collapsed ? 'w-[68px]' : 'w-[236px]'
        }`}
      >
        <div
          className={`flex h-16 items-center border-b border-white/20 px-3.5 ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          {!collapsed && (
            <Link
              to="/"
              className="flex items-center gap-2.5 rounded-[8px] px-1 py-1 text-text-inverse no-underline"
            >
              <BrandMark size={28} variant="inverse" />
              <span className="font-display text-[18px] text-text-inverse">
                BinusSpace
              </span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Minimize sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Minimize sidebar'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-white/25 bg-primary-dark/60 text-text-inverse transition-colors hover:bg-primary-dark"
          >
            {collapsed ? <ChevronsRightIcon size={15} /> : <ChevronsLeftIcon size={15} />}
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1.5 p-3">
          {!collapsed && (
            <div className="px-2.5 pt-1 pb-1 text-[11px] font-semibold tracking-[0.04em] text-text-inverse/80 uppercase">
              Workspace
            </div>
          )}

          <SidebarLink
            to="/"
            label="Dashboard"
            active={isDashboardActive}
            collapsed={collapsed}
            icon={<DashboardIcon size={17} />}
          />

          <SidebarLink
            to="/rooms"
            label="Rooms"
            active={isRoomsActive}
            collapsed={collapsed}
            icon={<RoomsIcon size={17} />}
          />

          <SidebarLink
            to="/my-bookings"
            label="My Bookings"
            active={isBookingsActive}
            collapsed={collapsed}
            badge={upcomingCount}
            icon={<CalendarIcon size={17} />}
          />
        </nav>
      </aside>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_10px_rgba(0,0,0,0.06)] md:hidden"
      >
        <Link
          to="/"
          aria-current={isDashboardActive ? 'page' : undefined}
          className={`flex min-h-[58px] flex-col items-center justify-center gap-1 border-t-2 text-[12px] font-semibold no-underline ${
            isDashboardActive
              ? 'border-accent text-primary-dark'
              : 'border-transparent text-text-secondary'
          }`}
        >
          <span
            className={`inline-flex h-7 w-11 items-center justify-center rounded-full ${
              isDashboardActive ? 'bg-subtle' : ''
            }`}
          >
            <DashboardIcon size={19} />
          </span>
          <span>Dashboard</span>
        </Link>

        <Link
          to="/rooms"
          aria-current={isRoomsActive ? 'page' : undefined}
          className={`flex min-h-[58px] flex-col items-center justify-center gap-1 border-t-2 text-[12px] font-semibold no-underline ${
            isRoomsActive
              ? 'border-accent text-primary-dark'
              : 'border-transparent text-text-secondary'
          }`}
        >
          <span
            className={`inline-flex h-7 w-11 items-center justify-center rounded-full ${
              isRoomsActive ? 'bg-subtle' : ''
            }`}
          >
            <RoomsIcon size={19} />
          </span>
          <span>Rooms</span>
        </Link>

        <Link
          to="/my-bookings"
          aria-current={isBookingsActive ? 'page' : undefined}
          className={`flex min-h-[58px] flex-col items-center justify-center gap-1 border-t-2 text-[12px] font-semibold no-underline ${
            isBookingsActive
              ? 'border-accent text-primary-dark'
              : 'border-transparent text-text-secondary'
          }`}
        >
          <span
            className={`inline-flex h-7 w-11 items-center justify-center rounded-full ${
              isBookingsActive ? 'bg-subtle' : ''
            }`}
          >
            <span className="relative inline-flex h-5 w-5 items-center justify-center">
              <CalendarIcon size={19} />
              <span
                data-testid="mobile-bookings-badge"
                className={`tabular-nums absolute -top-1.5 -right-2.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full border border-surface px-1 text-[10px] font-bold leading-none text-text-inverse ${
                  upcomingCount > 0 ? 'bg-danger' : 'bg-primary-dark'
                }`}
              >
                {upcomingCount}
              </span>
            </span>
          </span>
          <span>My Bookings</span>
        </Link>
      </nav>
    </>
  );
}

interface SidebarLinkProps {
  to: string;
  label: string;
  active: boolean;
  collapsed: boolean;
  badge?: number;
  icon: React.ReactNode;
}

function SidebarLink({ to, label, active, collapsed, badge, icon }: SidebarLinkProps) {
  return (
    <div className="group relative">
      <Link
        to={to}
        aria-current={active ? 'page' : undefined}
        aria-label={
          collapsed
            ? badge !== undefined
              ? `${label} (${badge} upcoming)`
              : label
            : undefined
        }
        className={`relative flex items-center rounded-[8px] text-[14px] font-semibold no-underline transition-colors ${
          collapsed ? 'justify-center px-0 py-2.5' : 'justify-between px-3 py-2.5'
        } ${
          active
            ? 'border-l-[3px] border-accent bg-primary-dark text-text-inverse shadow-[0_1px_3px_rgba(0,0,0,0.14)]'
            : 'text-text-inverse hover:bg-primary-dark/55'
        }`}
      >
        <span className="flex items-center gap-2.5">
          {icon}
          {!collapsed && <span>{label}</span>}
        </span>

        {badge !== undefined && !collapsed && (
          <span
            data-testid="sidebar-bookings-badge"
            className={`tabular-nums inline-flex min-w-[22px] items-center justify-center rounded-full px-1.5 py-0.5 text-[12px] font-bold leading-none text-text-inverse ${
              badge > 0 ? 'bg-danger' : 'bg-primary-dark/80'
            }`}
          >
            {badge}
          </span>
        )}

        {badge !== undefined && collapsed && (
          <span
            data-testid="sidebar-bookings-badge"
            className={`tabular-nums absolute -top-1 -right-1 inline-flex min-w-[18px] items-center justify-center rounded-full border border-surface px-1 py-0.5 text-[11px] font-bold leading-none text-text-inverse ${
              badge > 0 ? 'bg-danger' : 'bg-primary-dark'
            }`}
          >
            {badge}
          </span>
        )}
      </Link>

      {collapsed && (
        <div
          role="tooltip"
          className="pointer-events-none invisible absolute top-1/2 left-full z-40 ml-2.5 -translate-y-1/2 whitespace-nowrap rounded-[6px] bg-primary-dark px-2.5 py-1.5 text-[12px] font-medium text-text-inverse opacity-0 shadow-[0_4px_12px_rgba(0,0,0,0.16)] group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
        >
          {label}
        </div>
      )}
    </div>
  );
}
