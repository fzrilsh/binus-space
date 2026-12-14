import { useId, useMemo, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import { useCampusData } from '../api/campusData';
import { CancelBookingModal } from '../components/CancelBookingModal';
import { useBookings } from '../context/bookingsContext';
import { useToast } from '../context/toastContext';
import type { Room, UserBooking } from '../types';
import { formatShortDate, formatToastDate } from '../utils/dateTime';

type BookingsTab = 'upcoming' | 'past';

export function MyBookingsPage() {
  const { data, isLoading, isError, error, refetch } = useCampusData();
  const { upcomingBookings, pastBookings, cancelBooking } = useBookings();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<BookingsTab>('upcoming');
  const [bookingToCancel, setBookingToCancel] = useState<UserBooking | null>(null);

  const upcomingTabId = useId();
  const pastTabId = useId();
  const panelId = useId();

  const roomsById = useMemo(() => {
    const map = new Map<number, Room>();
    if (data) {
      for (const room of data.rooms) {
        map.set(room.id, room);
      }
    }
    return map;
  }, [data]);

  const displayedBookings = activeTab === 'upcoming' ? upcomingBookings : pastBookings;

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveTab((prev) => (prev === 'upcoming' ? 'past' : 'upcoming'));
    }
  };

  const handleConfirmCancel = (booking: UserBooking) => {
    cancelBooking(booking.id);
    const room = roomsById.get(booking.roomId);
    const roomLabel = room ? room.name : `Room ${booking.roomId}`;
    setBookingToCancel(null);
    showToast(
      'Booking cancelled',
      'success',
      6500,
      `${roomLabel} · ${formatToastDate(booking.date)}`
    );
  };

  return (
    <div>
      <header className="mb-5">
        <h1 className="font-display text-[26px] leading-[1.2] text-ink sm:text-[32px]">
          My Bookings
        </h1>
        <p className="mt-1 text-[14px] text-muted">
          Review upcoming reservations, jump to room schedules, or cancel bookings you no longer need.
        </p>
      </header>

      <div
        role="tablist"
        aria-label="Booking timeframe"
        className="mb-6 inline-flex items-center gap-1 rounded-full border border-hairline bg-surface-soft p-1.5"
      >
        <button
          id={upcomingTabId}
          role="tab"
          type="button"
          aria-selected={activeTab === 'upcoming'}
          aria-controls={panelId}
          tabIndex={activeTab === 'upcoming' ? 0 : -1}
          onClick={() => setActiveTab('upcoming')}
          onKeyDown={handleTabKeyDown}
          className={`tabular-nums min-h-[36px] rounded-full px-4 py-1.5 text-[13px] font-semibold ${
            activeTab === 'upcoming'
              ? 'bg-canvas text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
              : 'text-muted'
          }`}
        >
          Upcoming ({upcomingBookings.length})
        </button>

        <button
          id={pastTabId}
          role="tab"
          type="button"
          aria-selected={activeTab === 'past'}
          aria-controls={panelId}
          tabIndex={activeTab === 'past' ? 0 : -1}
          onClick={() => setActiveTab('past')}
          onKeyDown={handleTabKeyDown}
          className={`tabular-nums min-h-[36px] rounded-full px-4 py-1.5 text-[13px] font-semibold ${
            activeTab === 'past'
              ? 'bg-canvas text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
              : 'text-muted'
          }`}
        >
          Past ({pastBookings.length})
        </button>
      </div>

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={activeTab === 'upcoming' ? upcomingTabId : pastTabId}
      >
        {isLoading && (
          <div aria-label="Loading bookings" className="space-y-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="h-20 animate-pulse rounded-[12px] border border-hairline bg-surface-soft"
              />
            ))}
          </div>
        )}

        {isError && (
          <div
            role="alert"
            className="flex flex-col items-center justify-center rounded-[12px] border border-hairline bg-canvas px-6 py-12 text-center"
          >
            <h2 className="text-[18px] font-semibold text-ink">Unable to load room names</h2>
            <p className="mt-1 text-[14px] text-muted">
              {error instanceof Error ? error.message : 'Failed to load campus data.'}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-4 h-10 rounded-[8px] bg-primary px-5 text-[14px] font-semibold text-on-primary active:bg-primary-active"
            >
              Retry
            </button>
          </div>
        )}

        {!isLoading && !isError && displayedBookings.length === 0 && (
          <div className="flex flex-col items-center justify-center rounded-[12px] border border-hairline bg-surface-soft px-6 py-14 text-center">
            <h2 className="text-[17px] font-semibold text-ink">
              {activeTab === 'upcoming' ? 'No upcoming bookings.' : 'No past bookings.'}
            </h2>
            <p className="mt-1 max-w-md text-[14px] text-muted">
              {activeTab === 'upcoming'
                ? 'Find an available room to reserve a time slot for study or group meetings.'
                : 'Completed bookings will appear here after their scheduled start time passes.'}
            </p>
            <Link
              to="/rooms"
              className="mt-5 inline-flex h-11 items-center rounded-[8px] border border-hairline bg-canvas px-5 text-[14px] font-semibold text-ink no-underline active:bg-surface-card sm:h-10"
            >
              Browse rooms
            </Link>
          </div>
        )}

        {!isLoading && !isError && displayedBookings.length > 0 && (
          <ul className="space-y-3 lg:space-y-0 lg:divide-y lg:divide-hairline lg:overflow-hidden lg:rounded-[12px] lg:border lg:border-hairline lg:bg-canvas">
            {displayedBookings.map((booking) => {
              const room = roomsById.get(booking.roomId);
              const roomName = room ? room.name : `Room ${booking.roomId}`;
              const peopleLabel =
                booking.attendees === 1 ? '1 person' : `${booking.attendees} people`;

              return (
                <li
                  key={booking.id}
                  className="rounded-[12px] border border-hairline bg-canvas p-4 lg:grid lg:grid-cols-[125px_135px_minmax(0,1fr)_105px_96px] lg:items-center lg:gap-4 lg:rounded-none lg:border-0 lg:px-5 lg:py-4"
                >
                  {/* Mobile & tablet stacked card */}
                  <div className="flex items-start justify-between gap-3 lg:hidden">
                    <div className="min-w-0">
                      <Link
                        to={`/rooms/${booking.roomId}?date=${booking.date}`}
                        className="text-[15px] font-semibold text-ink underline decoration-hairline underline-offset-4"
                      >
                        {roomName}
                      </Link>
                      <p className="mt-1 text-[14px] font-medium text-body">{booking.purpose}</p>
                    </div>

                    {activeTab === 'upcoming' ? (
                      <button
                        type="button"
                        onClick={() => setBookingToCancel(booking)}
                        className="min-h-[40px] shrink-0 rounded-[8px] border border-hairline bg-canvas px-3.5 text-[13px] font-semibold text-ink active:bg-surface-card"
                      >
                        Cancel
                      </button>
                    ) : (
                      <span className="rounded-full bg-surface-card px-2.5 py-1 text-[12px] font-medium text-muted">
                        Completed
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px] lg:hidden">
                    <span className="rounded-full border border-hairline bg-surface-card px-2.5 py-0.5 font-semibold text-ink">
                      {formatShortDate(booking.date)}
                    </span>
                    <span className="tabular-nums rounded-full border border-hairline bg-surface-soft px-2.5 py-0.5 font-medium text-body">
                      {booking.startTime}–{booking.endTime}
                    </span>
                    <span className="text-muted">{peopleLabel}</span>
                  </div>

                  {/* Desktop table-like columns */}
                  <div className="hidden lg:block">
                    <span className="text-[14px] font-semibold text-ink">
                      {formatShortDate(booking.date)}
                    </span>
                  </div>

                  <div className="tabular-nums hidden text-[14px] font-medium text-body lg:block">
                    {booking.startTime}–{booking.endTime}
                  </div>

                  <div className="hidden min-w-0 truncate text-[14px] text-ink lg:block">
                    <Link
                      to={`/rooms/${booking.roomId}?date=${booking.date}`}
                      className="font-semibold text-ink underline decoration-hairline underline-offset-4"
                    >
                      {roomName}
                    </Link>
                    <span className="mx-2 text-muted">·</span>
                    <span className="text-body">{booking.purpose}</span>
                  </div>

                  <div className="hidden text-right text-[13px] text-muted lg:block">
                    {peopleLabel}
                  </div>

                  <div className="hidden justify-end lg:flex">
                    {activeTab === 'upcoming' ? (
                      <button
                        type="button"
                        onClick={() => setBookingToCancel(booking)}
                        className="h-9 rounded-[8px] border border-hairline bg-canvas px-3.5 text-[13px] font-semibold text-ink active:bg-surface-card"
                      >
                        Cancel
                      </button>
                    ) : (
                      <span className="text-[12px] font-medium text-muted">Completed</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <CancelBookingModal
        open={Boolean(bookingToCancel)}
        booking={bookingToCancel}
        room={bookingToCancel ? roomsById.get(bookingToCancel.roomId) : undefined}
        onClose={() => setBookingToCancel(null)}
        onConfirm={handleConfirmCancel}
      />
    </div>
  );
}
