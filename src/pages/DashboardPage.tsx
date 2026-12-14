import { useMemo } from 'react';
import { Link } from 'react-router';
import { useCampusData } from '../api/campusData';
import { BuildingIcon, ChevronRightIcon, ClockIcon, UsersIcon } from '../components/Icons';
import { useBookings } from '../context/bookingsContext';
import type { Room, RoomType } from '../types';
import { getRoomTodayAvailability } from '../utils/bookingValidation';
import {
  formatDisplayDate,
  formatLocalDate,
  formatRoomType,
  formatShortDate,
  isSunday,
} from '../utils/dateTime';

const TYPE_DOT: Record<RoomType, string> = {
  classroom: 'bg-primary',
  lab: 'bg-accent',
  meeting: 'bg-success',
  auditorium: 'bg-primary-dark',
};

interface RoomLiveStatus {
  room: Room;
  availableNow: boolean;
  label: string;
  tone: 'open' | 'busy' | 'booked' | 'closed';
}

export function DashboardPage() {
  const { data, isLoading, isError, error, refetch } = useCampusData();
  const { bookings, upcomingBookings, pastBookings, now } = useBookings();

  const todayStr = formatLocalDate(now);
  const sunday = isSunday(todayStr);

  const roomsById = useMemo(() => {
    const map = new Map<number, Room>();
    if (data) {
      for (const room of data.rooms) {
        map.set(room.id, room);
      }
    }
    return map;
  }, [data]);

  const roomStatuses = useMemo<RoomLiveStatus[]>(() => {
    if (!data) return [];
    return data.rooms.map((room) => {
      const status = getRoomTodayAvailability(room, data.schedules, bookings, now);
      return {
        room,
        availableNow: status.availableNow,
        label: status.pillText,
        tone: status.tone,
      };
    });
  }, [data, bookings, now]);

  const availableNowCount = useMemo(
    () => roomStatuses.filter((item) => item.availableNow).length,
    [roomStatuses]
  );

  const featuredRooms = useMemo(() => {
    return [...roomStatuses]
      .sort((a, b) => {
        if (a.availableNow !== b.availableNow) return a.availableNow ? -1 : 1;
        return a.room.name.localeCompare(b.room.name);
      })
      .slice(0, 4);
  }, [roomStatuses]);

  const nextBooking = upcomingBookings[0] ?? null;
  const followingBookings = upcomingBookings.slice(1, 4);

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium text-text-secondary">
            {formatDisplayDate(todayStr)}
          </p>
          <h1 className="mt-1 font-display text-[26px] leading-[1.2] text-text-primary sm:text-[32px]">
            Dashboard
          </h1>
        </div>

        <Link
          to="/rooms"
          className="inline-flex h-11 items-center rounded-[8px] bg-accent px-5 text-[14px] font-semibold text-text-inverse no-underline shadow-[0_1px_2px_rgba(0,0,0,0.08)] transition-colors hover:bg-accent-dark active:bg-accent-dark sm:h-10"
        >
          Book a room
        </Link>
      </header>

      {/* Real-data summary strip */}
      <section aria-label="Booking overview" className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <Link
          to="/my-bookings"
          className="rounded-[12px] border border-border border-t-[3px] border-t-primary bg-surface p-4 text-text-primary no-underline transition-colors hover:border-primary"
        >
          <p className="text-[13px] font-medium text-text-secondary">Upcoming bookings</p>
          <p className="tabular-nums mt-1.5 font-display text-[28px] leading-none text-primary-dark">
            {upcomingBookings.length}
          </p>
          <p className="mt-2 text-[12px] text-text-secondary">
            {nextBooking
              ? `Next: ${formatShortDate(nextBooking.date)}, ${nextBooking.startTime}`
              : 'No active reservations'}
          </p>
        </Link>

        <Link
          to="/rooms"
          className="rounded-[12px] border border-border border-t-[3px] border-t-success bg-surface p-4 text-text-primary no-underline transition-colors hover:border-primary"
        >
          <p className="text-[13px] font-medium text-text-secondary">Available right now</p>
          <p className="tabular-nums mt-1.5 font-display text-[28px] leading-none text-primary-dark">
            {isLoading ? '–' : sunday ? 'Closed' : `${availableNowCount} / ${data?.rooms.length ?? 0}`}
          </p>
          <p className="mt-2 text-[12px] text-text-secondary">
            {sunday
              ? 'Campus rooms reopen Monday'
              : 'Live status from weekly schedules'}
          </p>
        </Link>

        <Link
          to="/my-bookings"
          className="rounded-[12px] border border-border border-t-[3px] border-t-primary-dark bg-surface p-4 text-text-primary no-underline transition-colors hover:border-primary"
        >
          <p className="text-[13px] font-medium text-text-secondary">Past bookings</p>
          <p className="tabular-nums mt-1.5 font-display text-[28px] leading-none text-primary-dark">
            {pastBookings.length}
          </p>
          <p className="mt-2 text-[12px] text-text-secondary">Saved in this browser</p>
        </Link>
      </section>

      {isError && (
        <div
          role="alert"
          className="mb-6 flex flex-col items-center justify-center rounded-[12px] border border-border bg-surface px-6 py-10 text-center"
        >
          <h2 className="text-[17px] font-semibold text-text-primary">Unable to load campus rooms</h2>
          <p className="mt-1 text-[14px] text-text-secondary">
            {error instanceof Error ? error.message : 'Something went wrong while fetching room data.'}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-4 h-10 rounded-[8px] bg-primary px-5 text-[14px] font-semibold text-text-inverse hover:bg-primary-dark"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* Left: User's next booking & upcoming schedule */}
        <section
          aria-label="Your upcoming schedule"
          className="rounded-[12px] border border-border bg-surface p-5"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-[16px] font-semibold text-text-primary">Your upcoming schedule</h2>
            <Link
              to="/my-bookings"
              className="text-[13px] font-semibold text-primary-dark underline underline-offset-4 hover:text-primary"
            >
              Manage all
            </Link>
          </div>

          {!nextBooking ? (
            <div className="flex flex-col items-center justify-center rounded-[10px] border border-border bg-subtle px-5 py-10 text-center">
              <p className="text-[15px] font-semibold text-text-primary">No upcoming bookings yet.</p>
              <p className="mt-1 max-w-sm text-[13px] text-text-secondary">
                Browse campus rooms to check weekly class schedules and book an open time slot.
              </p>
              <Link
                to="/rooms"
                className="mt-4 inline-flex h-10 items-center rounded-[8px] bg-accent px-4 text-[13px] font-semibold text-text-inverse no-underline hover:bg-accent-dark"
              >
                Browse rooms
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {(() => {
                const nextRoom = roomsById.get(nextBooking.roomId);
                const nextRoomName = nextRoom ? nextRoom.name : `Room ${nextBooking.roomId}`;
                const peopleLabel =
                  nextBooking.attendees === 1 ? '1 person' : `${nextBooking.attendees} people`;

                return (
                  <div className="bg-binus-gradient rounded-[12px] p-5 text-text-inverse shadow-[0_6px_18px_rgba(201,110,5,0.22)]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-0.5 text-[12px] font-semibold text-accent-dark">
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full bg-accent"
                        />
                        <span>Next booking</span>
                      </span>
                      <span className="tabular-nums text-[13px] font-semibold text-text-inverse">
                        {formatShortDate(nextBooking.date)} · {nextBooking.startTime}–
                        {nextBooking.endTime}
                      </span>
                    </div>

                    <h3 className="mt-3 text-[19px] font-semibold text-text-inverse">
                      {nextRoomName}
                    </h3>
                    <p className="mt-1 text-[14px] text-text-inverse/95">{nextBooking.purpose}</p>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/25 pt-3.5">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-text-inverse/90">
                        {nextRoom && (
                          <span className="inline-flex items-center gap-1.5">
                            <BuildingIcon size={14} />
                            <span>
                              {nextRoom.building}, Floor {nextRoom.floor}
                            </span>
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1.5">
                          <UsersIcon size={14} />
                          <span>{peopleLabel}</span>
                        </span>
                      </div>

                      <Link
                        to={`/rooms/${nextBooking.roomId}?date=${nextBooking.date}`}
                        className="inline-flex h-9 items-center gap-1 rounded-[8px] bg-surface px-3.5 text-[13px] font-semibold text-primary-dark no-underline shadow-[0_1px_2px_rgba(0,0,0,0.08)] hover:bg-subtle"
                      >
                        <span>Open schedule</span>
                        <ChevronRightIcon size={14} />
                      </Link>
                    </div>
                  </div>
                );
              })()}

              {followingBookings.length > 0 && (
                <div>
                  <p className="mb-2 text-[12px] font-semibold tracking-[0.03em] text-text-secondary uppercase">
                    Coming up next
                  </p>
                  <ul className="divide-y divide-border rounded-[10px] border border-border bg-subtle">
                    {followingBookings.map((booking) => {
                      const room = roomsById.get(booking.roomId);
                      const roomName = room ? room.name : `Room ${booking.roomId}`;
                      return (
                        <li key={booking.id}>
                          <Link
                            to={`/rooms/${booking.roomId}?date=${booking.date}`}
                            className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-3 text-[13px] text-text-primary no-underline transition-colors hover:bg-surface"
                          >
                            <div className="min-w-0">
                              <span className="font-semibold text-primary-dark">{roomName}</span>
                              <span className="mx-1.5 text-text-secondary">·</span>
                              <span className="text-text-primary">{booking.purpose}</span>
                            </div>
                            <span className="tabular-nums shrink-0 text-[12px] font-medium text-text-secondary">
                              {formatShortDate(booking.date)}, {booking.startTime}–{booking.endTime}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right: Quick access rooms */}
        <section
          aria-label="Quick access rooms"
          className="rounded-[12px] border border-border bg-surface p-5"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-[16px] font-semibold text-text-primary">
              {availableNowCount > 0 ? 'Rooms available now' : 'Campus rooms'}
            </h2>
            <Link
              to="/rooms"
              className="text-[13px] font-semibold text-primary-dark underline underline-offset-4 hover:text-primary"
            >
              View all ({data?.rooms.length ?? 0})
            </Link>
          </div>

          {isLoading ? (
            <div aria-label="Loading rooms" className="space-y-2.5">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-[74px] animate-pulse rounded-[10px] border border-border bg-subtle"
                />
              ))}
            </div>
          ) : (
            <ul className="space-y-2.5">
              {featuredRooms.map(({ room, label, tone }) => {
                const dotClass =
                  tone === 'open'
                    ? 'bg-success'
                    : tone === 'booked'
                      ? 'bg-primary'
                      : tone === 'busy'
                        ? 'bg-accent'
                        : 'bg-text-secondary';

                return (
                  <li key={room.id}>
                    <Link
                      to={`/rooms/${room.id}`}
                      className="flex items-center justify-between gap-3 rounded-[10px] border border-border bg-subtle px-3.5 py-3 text-text-primary no-underline transition-colors hover:border-primary hover:bg-surface"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[14px] font-semibold text-text-primary">
                            {room.name}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full ${TYPE_DOT[room.type]}`}
                            />
                            <span>{formatRoomType(room.type)}</span>
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-text-secondary">
                          <span>
                            {room.building}, Floor {room.floor}
                          </span>
                          <span>{room.capacity} seats</span>
                          <span className="tabular-nums inline-flex items-center gap-1">
                            <ClockIcon size={12} />
                            <span>
                              {room.openTime}–{room.closeTime}
                            </span>
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-0.5 text-[12px] font-medium text-text-primary">
                          <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
                          <span className="hidden sm:inline">{label}</span>
                          <span className="sm:hidden">
                            {tone === 'open' ? 'Free' : tone === 'closed' ? 'Closed' : 'Busy'}
                          </span>
                        </span>
                        <ChevronRightIcon size={15} className="text-primary-dark" />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
