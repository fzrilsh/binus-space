import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useCampusData } from '../api/campusData';
import { BookingModal } from '../components/BookingModal';
import { EditTimeModal } from '../components/EditTimeModal';
import { ChevronLeftIcon, ChevronRightIcon } from '../components/Icons';
import { RoomTimeline } from '../components/RoomTimeline';
import { useBookings } from '../context/bookingsContext';
import type { RoomType, UserBooking } from '../types';
import {
  addDays,
  diffDays,
  formatDisplayDate,
  formatFacilityLabel,
  formatLocalDate,
  formatRoomType,
  isSunday,
  isValidDateString,
} from '../utils/dateTime';

const TYPE_DOT: Record<RoomType, string> = {
  classroom: 'bg-primary',
  lab: 'bg-accent',
  meeting: 'bg-success',
  auditorium: 'bg-primary-dark',
};

export function RoomDetailPage() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, isLoading, isError, error, refetch } = useCampusData();
  const { now } = useBookings();

  const todayStr = formatLocalDate(now);
  const maxDateStr = addDays(todayStr, 14);

  const selectedDate = useMemo(() => {
    const paramDate = searchParams.get('date');
    if (paramDate && isValidDateString(paramDate)) {
      const delta = diffDays(todayStr, paramDate);
      if (delta >= 0 && delta <= 14) return paramDate;
    }
    return todayStr;
  }, [searchParams, todayStr]);

  const [bookingModalState, setBookingModalState] = useState<{
    open: boolean;
    startTime: string;
    key: number;
  }>({ open: false, startTime: '', key: 0 });
  const [editingBooking, setEditingBooking] = useState<UserBooking | null>(null);

  const numericId = Number(id);
  const room = useMemo(() => {
    if (!data || Number.isNaN(numericId)) return undefined;
    return data.rooms.find((r) => r.id === numericId);
  }, [data, numericId]);

  const changeDate = (nextDate: string) => {
    if (!isValidDateString(nextDate)) return;
    const delta = diffDays(todayStr, nextDate);
    if (delta < 0 || delta > 14) return;
    const nextParams = new URLSearchParams(searchParams);
    if (nextDate === todayStr) {
      nextParams.delete('date');
    } else {
      nextParams.set('date', nextDate);
    }
    setSearchParams(nextParams, { replace: true });
  };

  if (isLoading) {
    return (
      <div aria-label="Loading room details" className="space-y-4">
        <div className="h-8 w-56 animate-pulse rounded-[8px] bg-surface" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
          <div className="h-[280px] animate-pulse rounded-[12px] bg-surface" />
          <div className="h-[520px] animate-pulse rounded-[12px] bg-surface" />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="flex flex-col items-center justify-center rounded-[12px] border border-border bg-surface px-6 py-14 text-center"
      >
        <h1 className="font-display text-[24px] text-text-primary">
          Unable to load room
        </h1>
        <p className="mt-1 text-[14px] text-text-secondary">
          {error instanceof Error ? error.message : 'Failed to fetch room details.'}
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-4 h-10 rounded-[8px] bg-primary px-5 text-[14px] font-semibold text-text-inverse hover:bg-primary-dark"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!room || !data) {
    return (
      <div className="flex min-h-[380px] flex-col items-center justify-center rounded-[12px] border border-border bg-surface px-6 py-16 text-center">
        <p className="font-display text-[36px] text-text-secondary">?</p>
        <h1 className="mt-2 font-display text-[24px] text-text-primary sm:text-[26px]">
          Room not found
        </h1>
        <p className="mt-1 text-[14px] text-text-secondary">
          There is no room with ID {id}.
        </p>
        <Link
          to="/rooms"
          className="mt-5 inline-flex h-10 items-center rounded-[8px] border border-border bg-surface px-4 text-[14px] font-semibold text-primary-dark no-underline hover:bg-subtle"
        >
          Back to rooms
        </Link>
      </div>
    );
  }

  const canGoPrev = diffDays(todayStr, selectedDate) > 0;
  const canGoNext = diffDays(todayStr, selectedDate) < 14;

  let nextOpenDate: string | null = null;
  {
    let candidate = addDays(selectedDate, 1);
    while (diffDays(todayStr, candidate) <= 14 && isSunday(candidate)) {
      candidate = addDays(candidate, 1);
    }
    if (diffDays(todayStr, candidate) <= 14) {
      nextOpenDate = candidate;
    }
  }

  const openModalEmpty = () => {
    setBookingModalState((prev) => ({ open: true, startTime: '', key: prev.key + 1 }));
  };

  const openModalWithStart = (startTime: string) => {
    setBookingModalState((prev) => ({ open: true, startTime, key: prev.key + 1 }));
  };

  return (
    <div>
      <div
        data-testid="sticky-room-header"
        className="mb-5 bg-subtle lg:sticky lg:top-0 lg:z-40 lg:-mt-7 lg:mb-0 lg:flex lg:h-[104px] lg:flex-col lg:justify-end lg:pt-5 lg:pb-4"
      >
        <nav aria-label="Breadcrumb" className="mb-1.5 flex items-center gap-2 text-[13px] text-text-secondary">
          <Link to="/rooms" className="text-primary-dark no-underline hover:underline">
            Rooms
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-medium text-text-primary">{room.name}</span>
        </nav>

        <header className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-[26px] leading-[1.2] text-text-primary sm:text-[32px]">
            {room.name}
          </h1>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-0.5 text-[12px] font-medium text-text-primary">
            <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${TYPE_DOT[room.type]}`} />
            <span>{formatRoomType(room.type)}</span>
          </span>
        </header>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="self-start rounded-[12px] border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:sticky lg:top-[104px]">
          <h2 className="text-[15px] font-semibold text-text-primary">Room info</h2>

          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-[13px] lg:grid-cols-1">
            <div className="flex flex-col gap-0.5 lg:flex-row lg:justify-between lg:gap-3">
              <dt className="text-text-secondary">Building</dt>
              <dd className="font-medium text-text-primary lg:text-right">
                {room.building}, Floor {room.floor}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5 lg:flex-row lg:justify-between lg:gap-3">
              <dt className="text-text-secondary">Type</dt>
              <dd className="font-medium text-text-primary lg:text-right">{formatRoomType(room.type)}</dd>
            </div>
            <div className="flex flex-col gap-0.5 lg:flex-row lg:justify-between lg:gap-3">
              <dt className="text-text-secondary">Capacity</dt>
              <dd className="font-medium text-text-primary lg:text-right">{room.capacity} people</dd>
            </div>
            <div className="flex flex-col gap-0.5 lg:flex-row lg:justify-between lg:gap-3">
              <dt className="text-text-secondary">Hours</dt>
              <dd className="tabular-nums text-[13px] font-medium text-text-primary lg:text-right">
                {room.openTime}–{room.closeTime}, Mon–Sat
              </dd>
            </div>
            <div className="col-span-2 lg:col-span-1">
              <dt className="mb-2 text-text-secondary">Facilities</dt>
              <dd className="flex flex-wrap gap-1.5">
                {room.facilities.map((facility) => (
                  <span
                    key={facility}
                    className="rounded-full border border-border bg-subtle px-2.5 py-0.5 text-[12px] font-medium text-text-secondary"
                  >
                    {formatFacilityLabel(facility)}
                  </span>
                ))}
              </dd>
            </div>
          </dl>

          <button
            type="button"
            onClick={openModalEmpty}
            className="mt-5 h-11 w-full rounded-[8px] bg-accent px-4 text-[14px] font-semibold text-text-inverse shadow-[0_1px_2px_rgba(0,0,0,0.08)] transition-colors hover:bg-accent-dark active:bg-accent-dark lg:h-10"
          >
            Book this room
          </button>
        </aside>

        <section aria-label="Room schedule" className="min-w-0">
          <RoomTimeline
            room={room}
            allRooms={data.rooms}
            schedules={data.schedules}
            selectedDate={selectedDate}
            dateHeader={
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[12px] border border-border bg-surface p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!canGoPrev}
                    onClick={() => changeDate(addDays(selectedDate, -1))}
                    aria-label="Previous day"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-border bg-surface text-text-primary hover:bg-subtle disabled:bg-subtle disabled:text-text-secondary/50 sm:h-9 sm:w-9"
                  >
                    <ChevronLeftIcon size={16} />
                  </button>

                  <span className="min-w-[175px] text-center text-[14px] font-semibold text-text-primary sm:min-w-[200px] sm:text-[15px]">
                    {formatDisplayDate(selectedDate)}
                  </span>

                  <button
                    type="button"
                    disabled={!canGoNext}
                    onClick={() => changeDate(addDays(selectedDate, 1))}
                    aria-label="Next day"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-border bg-surface text-text-primary hover:bg-subtle disabled:bg-subtle disabled:text-text-secondary/50 sm:h-9 sm:w-9"
                  >
                    <ChevronRightIcon size={16} />
                  </button>

                  {selectedDate !== todayStr && (
                    <button
                      type="button"
                      onClick={() => changeDate(todayStr)}
                      className="h-10 rounded-[8px] border border-border bg-subtle px-3 text-[13px] font-semibold text-primary-dark hover:border-primary sm:h-9"
                    >
                      Today
                    </button>
                  )}
                </div>

                <div className="w-full sm:w-auto">
                  <label htmlFor="timeline-date-picker" className="visually-hidden">
                    Select schedule date
                  </label>
                  <input
                    id="timeline-date-picker"
                    type="date"
                    value={selectedDate}
                    min={todayStr}
                    max={maxDateStr}
                    onChange={(e) => {
                      if (e.target.value) changeDate(e.target.value);
                    }}
                    className="tabular-nums h-10 w-full rounded-[8px] border border-border bg-subtle px-3 text-[13px] font-medium text-text-primary sm:h-9 sm:w-auto"
                  />
                </div>
              </div>
            }
            onSelectFreeSlot={openModalWithStart}
            onEditBooking={(booking) => setEditingBooking(booking)}
            onJumpNextOpenDay={nextOpenDate ? () => changeDate(nextOpenDate) : undefined}
          />
        </section>
      </div>

      {bookingModalState.open && (
        <BookingModal
          key={bookingModalState.key}
          open={bookingModalState.open}
          onClose={() => setBookingModalState((prev) => ({ ...prev, open: false }))}
          room={room}
          allRooms={data.rooms}
          schedules={data.schedules}
          initialDate={selectedDate}
          initialStartTime={bookingModalState.startTime}
        />
      )}

      {editingBooking && (
        <EditTimeModal
          key={editingBooking.id}
          open={Boolean(editingBooking)}
          onClose={() => setEditingBooking(null)}
          booking={editingBooking}
          room={room}
          allRooms={data.rooms}
          schedules={data.schedules}
        />
      )}
    </div>
  );
}
