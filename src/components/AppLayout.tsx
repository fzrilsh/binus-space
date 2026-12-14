import { Link, Outlet } from 'react-router';
import { BrandMark } from './Icons';
import { Sidebar } from './Sidebar';

export function AppLayout() {
  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas text-ink md:flex-row">
      <a
        href="#main-content"
        className="visually-hidden fixed top-3 left-3 z-50 rounded-[8px] bg-primary px-3 py-2 text-[13px] font-semibold text-on-primary"
      >
        Skip to main content
      </a>

      {/* Mobile compact header */}
      <header className="sticky top-0 z-20 flex h-14 items-center border-b border-hairline bg-canvas px-4 md:hidden">
        <Link to="/" className="flex items-center gap-2 text-ink no-underline">
          <BrandMark size={26} />
          <span className="font-display text-[17px] text-ink">
            BinusSpace
          </span>
        </Link>
      </header>

      <Sidebar />

      <main
        id="main-content"
        className="min-w-0 flex-1 bg-canvas px-4 pt-5 pb-24 sm:px-6 md:px-8 md:py-7"
      >
        <div className="mx-auto max-w-[1200px]">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
