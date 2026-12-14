import { Link, Outlet } from 'react-router';
import { BrandMark } from './Icons';
import { Sidebar } from './Sidebar';

export function AppLayout() {
  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-subtle text-text-primary md:flex-row">
      <a
        href="#main-content"
        className="visually-hidden fixed top-3 left-3 z-50 rounded-[8px] bg-primary-dark px-3 py-2 text-[13px] font-semibold text-text-inverse"
      >
        Skip to main content
      </a>

      {/* Mobile compact header */}
      <header className="z-20 flex h-14 shrink-0 items-center border-b border-primary-dark/20 bg-primary px-4 text-text-inverse md:hidden">
        <Link to="/" className="flex items-center gap-2 text-text-inverse no-underline">
          <BrandMark size={26} variant="inverse" />
          <span className="font-display text-[17px] text-text-inverse">
            BinusSpace
          </span>
        </Link>
      </header>

      <Sidebar />

      <main
        id="main-content"
        className="min-w-0 flex-1 overflow-y-auto overscroll-none bg-subtle px-4 sm:px-6 md:px-8"
      >
        <div className="mx-auto max-w-[1200px] py-5 md:py-7">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
