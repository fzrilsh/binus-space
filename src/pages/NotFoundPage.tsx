import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[380px] flex-col items-center justify-center rounded-[12px] border border-hairline bg-surface-soft px-6 py-14 text-center sm:min-h-[440px]">
      <span className="tabular-nums rounded-full border border-hairline bg-canvas px-3 py-1 text-[13px] font-semibold text-muted">
        404
      </span>
      <h1 className="mt-3 font-display text-[24px] leading-[1.2] text-ink sm:text-[28px]">
        Page not found
      </h1>
      <p className="mt-1.5 text-[14px] text-muted">
        The page you&apos;re looking for doesn&apos;t exist.
      </p>
      <Link
        to="/rooms"
        className="mt-6 inline-flex h-11 items-center rounded-[8px] border border-hairline bg-canvas px-5 text-[14px] font-semibold text-ink no-underline active:bg-surface-card sm:h-10"
      >
        Go to Rooms
      </Link>
    </div>
  );
}
