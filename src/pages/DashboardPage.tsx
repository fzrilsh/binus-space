import { useMemo } from 'react';
import { Link } from 'react-router';
import { useCampusData } from '../api/campusData';
import { BuildingIcon, ChevronRightIcon, ClockIcon, UsersIcon } from '../components/Icons';
import { useBookings } from '../context/bookingsContext';
import type { ClassSchedule, Room, RoomType, UserBooking } from '../types';
import {
  formatDisplayDate,
  formatLocalDate,
  formatRoomType,
  formatShortDate,
  isSunday,
  minutesToTime,
  timeToMinutes,
} from '../utils/dateTime';

const TYPE_DOT: Record<RoomType, string> = {
  classroom: 'bg-brand-accent',
  lab: 'bg-badge-orange',
  meeting: 'bg-badge-emerald',
  auditorium: 'bg-badge-violet',
};

interface RoomLiveStatus {
  room: Room;
  availableNow: boolean;
  label: string;
  tone: 'open' | 'busy' | 'booked' | 'closed';
}

function computeRoomLiveStatus(
  room: Room,
  schedules: ClassSchedule[],
  userBookings: UserBooking[],
  now: Date
): RoomLiveStatus {
  const todayStr = formatLocalDate(now);
  if (isSunday(todayStr)) {
    return { room, availableNow: false, label: 'Closed on Sunday', tone: 'closed' };
  }

  const openMinutes = timeToMinutes(room.openTime);
  const closeMinutes = timeToMinutes(room.closeTime);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  if (currentMinutes < openMinutes) {
    return { room, availableNow: false, label: `Opens ${room.openTime}`, tone: 'closed' };
  }
  if (currentMinutes >= closeMinutes) {
    return { room, availableNow: false, label: 'Closed for today', tone: 'closed' };
  }

  const dayOfWeek = now.getDay();
  const occupied = [
    ...schedules
      .filter((s) => s.roomId === room.id && s.dayOfWeek === dayOfWeek)
      .map((s) => ({
        start: timeToMinutes(s.start),
        end: timeToMinutes(s.end),
        kind: 'class' as const,
      })),
    ...userBookings
      .filter((b) => b.roomId === room.id && b.date === todayStr)
      .map((b) => ({
        start: timeToMinutes(b.startTime),
        end: timeToMinutes(b.endTime),
        kind: 'booking' as const,
      })),
  ].sort((a, b) => a.start - b.start);

  const active = occupied.find(
    (seg) => currentMinutes >= seg.start && currentMinutes < seg.end
  );
  if (active) {
    return {
      room,
      availableNow: false,
      label:
        active.kind === 'booking'
          ? `Your booking until ${minutesToTime(active.end)}`
          : `In class until ${minutesToTime(active.end)}`,
      tone: active.kind === 'booking' ? 'booked' : 'busy',
    };
  }

  const next = occupied.find((seg) => seg.start > currentMinutes);
  return {
    room,
    availableNow: true,
    label: next ? `Free until ${minutesToTime(next.start)}` : `Free until ${room.closeTime}`,
    tone: 'open',
  };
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
    return data.rooms.map((room) =>
      computeRoomLiveStatus(room, data.schedules, bookings, now)
    );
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
          <p className="text-[13px] font-medium text-muted">{formatDisplayDate(todayStr)}</p>
          <h1 className="mt-1 font-display text-[26px] leading-[1.2] text-ink sm:text-[32px]">
            Dashboard
          </h1>
        </div>

        <Link
          to="/rooms"
          className="inline-flex h-11 items-center rounded-[8px] bg-primary px-5 text-[14px] font-semibold text-on-primary no-underline active:bg-primary-active sm:h-10"
        >
          Book a room
        </Link>
      </header>

      {/* Real-data summary strip */}
      <section aria-label="Booking overview" className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <Link
          to="/my-bookings"
          className="rounded-[12px] border border-hairline bg-surface-soft p-4 text-ink no-underline active:bg-surface-card"
        >
          <p className="text-[13px] font-medium text-muted">Upcoming bookings</p>
          <p className="tabular-nums mt-1.5 font-display text-[28px] leading-none text-ink">
            {upcomingBookings.length}
          </p>
          <p className="mt-2 text-[12px] text-muted">
            {nextBooking
              ? `Next: ${formatShortDate(nextBooking.date)}, ${nextBooking.startTime}`
              : 'No active reservations'}
          </p>
        </Link>

        <Link
          to="/rooms"
          className="rounded-[12px] border border-hairline bg-surface-soft p-4 text-ink no-underline active:bg-surface-card"
        >
          <p className="text-[13px] font-medium text-muted">Available right now</p>
          <p className="tabular-nums mt-1.5 font-display text-[28px] leading-none text-ink">
            {isLoading ? '–' : sunday ? 'Closed' : `${availableNowCount} / ${data?.rooms.length ?? 0}`}
          </p>
          <p className="mt-2 text-[12px] text-muted">
            {sunday
              ? 'Campus rooms reopen Monday'
              : 'Live status from weekly schedules'}
          </p>
        </Link>

        <Link
          to="/my-bookings"
          className="rounded-[12px] border border-hairline bg-surface-soft p-4 text-ink no-underline active:bg-surface-card"
        >
          <p className="text-[13px] font-medium text-muted">Past bookings</p>
          <p className="tabular-nums mt-1.5 font-display text-[28px] leading-none text-ink">
            {pastBookings.length}
          </p>
          <p className="mt-2 text-[12px] text-muted">Saved in this browser</p>
        </Link>
      </section>

      {isError && (
        <div
          role="alert"
          className="mb-6 flex flex-col items-center justify-center rounded-[12px] border border-hairline bg-canvas px-6 py-10 text-center"
        >
          <h2 className="text-[17px] font-semibold text-ink">Unable to load campus rooms</h2>
          <p className="mt-1 text-[14px] text-muted">
            {error instanceof Error ? error.message : 'Something went wrong while fetching room data.'}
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* Left: User's next booking & upcoming schedule */}
        <section
          aria-label="Your upcoming schedule"
          className="rounded-[12px] border border-hairline bg-canvas p-5"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-[16px] font-semibold text-ink">Your upcoming schedule</h2>
            <Link
              to="/my-bookings"
              className="text-[13px] font-medium text-muted underline underline-offset-4 active:text-ink"
            >
              Manage all
            </Link>
          </div>

          {!nextBooking ? (
            <div className="flex flex-col items-center justify-center rounded-[10px] border border-hairline bg-surface-soft px-5 py-10 text-center">
              <p className="text-[15px] font-semibold text-ink">No upcoming bookings yet.</p>
              <p className="mt-1 max-w-sm text-[13px] text-muted">
                Browse campus rooms to check weekly class schedules and book an open time slot.
              </p>
              <Link
                to="/rooms"
                className="mt-4 inline-flex h-10 items-center rounded-[8px] border border-hairline bg-canvas px-4 text-[13px] font-semibold text-ink no-underline active:bg-surface-card"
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
                  <div className="rounded-[10px] border-[1.5px] border-ink bg-canvas p-4 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface-card px-2.5 py-0.5 text-[12px] font-semibold text-ink">
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full bg-brand-accent"
                        />
                        <span>Next booking</span>
                      </span>
                      <span className="tabular-nums text-[13px] font-semibold text-ink">
                        {formatShortDate(nextBooking.date)} · {nextBooking.startTime}–
                        {nextBooking.endTime}
                      </span>
                    </div>

                    <h3 className="mt-3 text-[18px] font-semibold text-ink">{nextRoomName}</h3>
                    <p className="mt-1 text-[14px] text-body">{nextBooking.purpose}</p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-hairline-soft pt-3">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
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
                        className="inline-flex h-9 items-center gap-1 rounded-[8px] border border-hairline bg-surface-soft px-3 text-[13px] font-semibold text-ink no-underline active:bg-surface-card"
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
                  <p className="mb-2 text-[12px] font-semibold tracking-[0.03em] text-muted uppercase">
                    Coming up next
                  </p>
                  <ul className="divide-y divide-hairline rounded-[10px] border border-hairline bg-surface-soft">
                    {followingBookings.map((booking) => {
                      const room = roomsById.get(booking.roomId);
                      const roomName = room ? room.name : `Room ${booking.roomId}`;
                      return (
                        <li key={booking.id}>
                          <Link
                            to={`/rooms/${booking.roomId}?date=${booking.date}`}
                            className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-3 text-[13px] text-ink no-underline active:bg-surface-card"
                          >
                            <div className="min-w-0">
                              <span className="font-semibold">{roomName}</span>
                              <span className="mx-1.5 text-muted">·</span>
                              <span className="text-body">{booking.purpose}</span>
                            </div>
                            <span className="tabular-nums shrink-0 text-[12px] font-medium text-muted">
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
          className="rounded-[12px] border border-hairline bg-canvas p-5"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-[16px] font-semibold text-ink">
              {availableNowCount > 0 ? 'Rooms available now' : 'Campus rooms'}
            </h2>
            <Link
              to="/rooms"
              className="text-[13px] font-medium text-muted underline underline-offset-4 active:text-ink"
            >
              View all ({data?.rooms.length ?? 0})
            </Link>
          </div>

          {isLoading ? (
            <div aria-label="Loading rooms" className="space-y-2.5">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-[74px] animate-pulse rounded-[10px] border border-hairline bg-surface-soft"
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
                      ? 'bg-brand-accent'
                      : tone === 'busy'
                        ? 'bg-warning'
                        : 'bg-muted';

                return (
                  <li key={room.id}>
                    <Link
                      to={`/rooms/${room.id}`}
                      className="flex items-center justify-between gap-3 rounded-[10px] border border-hairline bg-surface-soft px-3.5 py-3 text-ink no-underline active:bg-surface-card"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[14px] font-semibold text-ink">{room.name}</span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-hairline bg-canvas px-2 py-0.5 text-[11px] font-medium text-body">
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full ${TYPE_DOT[room.type]}`}
                            />
                            <span>{formatRoomType(room.type)}</span>
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-muted">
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
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-canvas px-2.5 py-0.5 text-[12px] font-medium text-ink">
                          <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
                          <span className="hidden sm:inline">{label}</span>
                          <span className="sm:hidden">
                            {tone === 'open' ? 'Free' : tone === 'closed' ? 'Closed' : 'Busy'}
                          </span>
                        </span>
                        <ChevronRightIcon size={15} className="text-muted" />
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
