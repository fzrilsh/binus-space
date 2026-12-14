import {
  useEffect,
  useMemo,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { useBookings } from '../context/bookingsContext';
import { useToast } from '../context/toastContext';
import type { ClassSchedule, Room, UserBooking } from '../types';
import { timesOverlap, validateBooking } from '../utils/bookingValidation';
import {
  formatLocalDate,
  formatToastDate,
  getDayOfWeek,
  isBookingPast,
  isSunday,
  minutesToTime,
  timeToMinutes,
} from '../utils/dateTime';
import { GripVerticalIcon, PlusIcon } from './Icons';

const SLOT_MINUTES = 30;
const SLOT_HEIGHT_PX = 34;

interface RoomTimelineProps {
  room: Room;
  allRooms: Room[];
  schedules: ClassSchedule[];
  selectedDate: string;
  dateHeader: ReactNode;
  onSelectFreeSlot: (startTime: string) => void;
  onEditBooking: (booking: UserBooking) => void;
  onJumpNextOpenDay?: () => void;
}

interface DragState {
  booking: UserBooking;
  startClientY: number;
  initialScrollTop: number;
  initialStartMinutes: number;
  durationMinutes: number;
  targetStartMinutes: number;
  activated: boolean;
}

function getMainScrollTop(): number {
  return document.getElementById('main-content')?.scrollTop ?? window.scrollY;
}

interface OpenWindow {
  startMinutes: number;
  endMinutes: number;
  startTime: string;
  endTime: string;
}

export function RoomTimeline({
  room,
  allRooms,
  schedules,
  selectedDate,
  dateHeader,
  onSelectFreeSlot,
  onEditBooking,
  onJumpNextOpenDay,
}: RoomTimelineProps) {
  const { bookings, now, updateBookingTime } = useBookings();
  const { showToast } = useToast();
  const [dragState, setDragState] = useState<DragState | null>(null);

  const sunday = isSunday(selectedDate);
  const openMinutes = timeToMinutes(room.openTime);
  const closeMinutes = timeToMinutes(room.closeTime);
  const totalSlots = Math.max(1, Math.floor((closeMinutes - openMinutes) / SLOT_MINUTES));
  const totalHeightPx = totalSlots * SLOT_HEIGHT_PX;

  const todayStr = formatLocalDate(now);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const isToday = selectedDate === todayStr;

  const dayOfWeek = getDayOfWeek(selectedDate);
  const daySchedules = useMemo(
    () =>
      schedules
        .filter((s) => s.roomId === room.id && s.dayOfWeek === dayOfWeek)
        .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)),
    [schedules, room.id, dayOfWeek]
  );

  const dayBookings = useMemo(
    () =>
      bookings
        .filter((b) => b.roomId === room.id && b.date === selectedDate)
        .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)),
    [bookings, room.id, selectedDate]
  );

  const slotRows = useMemo(() => {
    const rows: {
      startMinutes: number;
      label: string;
      isHourBoundary: boolean;
      isOccupied: boolean;
      isPastSlot: boolean;
    }[] = [];

    for (let i = 0; i < totalSlots; i++) {
      const startMinutes = openMinutes + i * SLOT_MINUTES;
      const endMinutes = startMinutes + SLOT_MINUTES;
      const isOccupiedByClass = daySchedules.some((s) =>
        timesOverlap(startMinutes, endMinutes, timeToMinutes(s.start), timeToMinutes(s.end))
      );
      const isOccupiedByBooking = dayBookings.some((b) =>
        timesOverlap(
          startMinutes,
          endMinutes,
          timeToMinutes(b.startTime),
          timeToMinutes(b.endTime)
        )
      );
      const isPastSlot =
        selectedDate < todayStr || (isToday && startMinutes <= currentMinutes);

      rows.push({
        startMinutes,
        label: minutesToTime(startMinutes),
        isHourBoundary: startMinutes % 60 === 0,
        isOccupied: isOccupiedByClass || isOccupiedByBooking,
        isPastSlot,
      });
    }
    return rows;
  }, [
    totalSlots,
    openMinutes,
    daySchedules,
    dayBookings,
    selectedDate,
    todayStr,
    isToday,
    currentMinutes,
  ]);

  const openWindows = useMemo<OpenWindow[]>(() => {
    if (sunday) return [];
    const windows: OpenWindow[] = [];
    let currentStart: number | null = null;

    for (const slot of slotRows) {
      const bookable = !slot.isOccupied && !slot.isPastSlot;
      if (bookable && currentStart === null) {
        currentStart = slot.startMinutes;
      } else if (!bookable && currentStart !== null) {
        windows.push({
          startMinutes: currentStart,
          endMinutes: slot.startMinutes,
          startTime: minutesToTime(currentStart),
          endTime: minutesToTime(slot.startMinutes),
        });
        currentStart = null;
      }
    }

    if (currentStart !== null) {
      windows.push({
        startMinutes: currentStart,
        endMinutes: closeMinutes,
        startTime: minutesToTime(currentStart),
        endTime: minutesToTime(closeMinutes),
      });
    }
    return windows;
  }, [sunday, slotRows, closeMinutes]);

  const dragValidation = useMemo(() => {
    if (!dragState || !dragState.activated) return null;
    const candidateStart = minutesToTime(dragState.targetStartMinutes);
    const candidateEnd = minutesToTime(
      dragState.targetStartMinutes + dragState.durationMinutes
    );
    return validateBooking(
      {
        date: selectedDate,
        startTime: candidateStart,
        endTime: candidateEnd,
        attendees: dragState.booking.attendees,
        purpose: dragState.booking.purpose,
      },
      room,
      allRooms,
      schedules,
      bookings,
      {
        excludeBookingId: dragState.booking.id,
        now,
        skipPurposeAndAttendees: true,
      }
    );
  }, [dragState, selectedDate, room, allRooms, schedules, bookings, now]);

  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (e: globalThis.PointerEvent) => {
      const scrollDelta = getMainScrollTop() - dragState.initialScrollTop;
      const deltaY = e.clientY - dragState.startClientY + scrollDelta;
      const movedEnough = dragState.activated || Math.abs(deltaY) >= 5;
      if (!movedEnough) return;

      const deltaSlots = Math.round(deltaY / SLOT_HEIGHT_PX);
      const maxStart = closeMinutes - dragState.durationMinutes;
      const clampedStart = Math.max(
        openMinutes,
        Math.min(maxStart, dragState.initialStartMinutes + deltaSlots * SLOT_MINUTES)
      );

      setDragState((prev) =>
        prev
          ? {
              ...prev,
              activated: true,
              targetStartMinutes: clampedStart,
            }
          : null
      );
    };

    const handlePointerUp = () => {
      if (dragState.activated) {
        const newStart = minutesToTime(dragState.targetStartMinutes);
        const newEnd = minutesToTime(
          dragState.targetStartMinutes + dragState.durationMinutes
        );

        if (dragState.targetStartMinutes !== dragState.initialStartMinutes) {
          const check = validateBooking(
            {
              date: selectedDate,
              startTime: newStart,
              endTime: newEnd,
              attendees: dragState.booking.attendees,
              purpose: dragState.booking.purpose,
            },
            room,
            allRooms,
            schedules,
            bookings,
            {
              excludeBookingId: dragState.booking.id,
              now,
              skipPurposeAndAttendees: true,
            }
          );

          if (check.valid) {
            updateBookingTime(dragState.booking.id, newStart, newEnd);
            showToast(
              'Booking moved',
              'success',
              6500,
              `${room.name} · ${formatToastDate(selectedDate)}, ${newStart}–${newEnd}`
            );
          } else {
            showToast(
              "Can't move booking here",
              'error',
              6500,
              check.firstError ?? 'This time slot is unavailable.'
            );
          }
        }
      }
      setDragState(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDragState(null);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    dragState,
    openMinutes,
    closeMinutes,
    selectedDate,
    room,
    allRooms,
    schedules,
    bookings,
    now,
    updateBookingTime,
    showToast,
  ]);

  const startDrag = (e: ReactPointerEvent<HTMLDivElement>, booking: UserBooking) => {
    if (e.button !== 0) return;
    if (isBookingPast(booking, now)) return;
    e.preventDefault();
    const initialStartMinutes = timeToMinutes(booking.startTime);
    const durationMinutes = timeToMinutes(booking.endTime) - initialStartMinutes;
    setDragState({
      booking,
      startClientY: e.clientY,
      initialScrollTop: getMainScrollTop(),
      initialStartMinutes,
      durationMinutes,
      targetStartMinutes: initialStartMinutes,
      activated: false,
    });
  };

  if (sunday) {
    return (
      <div>
        <div
          data-testid="sticky-schedule-header"
          className="mb-3 bg-subtle lg:sticky lg:top-[102px] lg:z-30 lg:-mt-[2px] lg:pt-[2px] lg:pb-2"
        >
          {dateHeader}
        </div>
        <div className="flex min-h-[340px] flex-col items-center justify-center rounded-[12px] border border-border bg-surface px-6 py-12 text-center">
          <span className="rounded-full border border-border bg-subtle px-3 py-1 text-[12px] font-medium text-text-secondary">
            Sunday Schedule
          </span>
          <p className="mt-3 font-display text-[26px] text-text-primary">Closed</p>
          <p className="mt-1.5 max-w-sm text-[14px] text-text-secondary">
            This room is closed on Sundays. Select Monday through Saturday to view open slots.
          </p>
        </div>
      </div>
    );
  }

  const nowOffsetPx =
    isToday && currentMinutes >= openMinutes && currentMinutes <= closeMinutes
      ? ((currentMinutes - openMinutes) / SLOT_MINUTES) * SLOT_HEIGHT_PX
      : null;

  return (
    <div>
      {/* Sticky Date Navigator + Date Selector + Available windows */}
      <div
        data-testid="sticky-schedule-header"
        className="mb-3 space-y-3 bg-subtle lg:sticky lg:top-[102px] lg:z-30 lg:-mt-[2px] lg:pt-[2px] lg:pb-2"
      >
        {dateHeader}

        <div className="rounded-[12px] border border-border bg-surface p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-text-primary">
              Available windows (click to book)
            </span>
            <div className="flex flex-wrap items-center gap-3.5 text-[12px] text-text-secondary">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-success" />
                <span>Free</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-accent" />
                <span>Class (locked)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-primary" />
                <span>Your booking</span>
              </span>
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {openWindows.length === 0 ? (
              <>
                <span className="text-[13px] text-text-secondary">
                  No open slots remaining for this date.
                </span>
                {onJumpNextOpenDay && (
                  <button
                    type="button"
                    onClick={onJumpNextOpenDay}
                    className="rounded-full border border-primary bg-surface px-3 py-1 text-[12px] font-semibold text-primary-dark hover:bg-subtle"
                  >
                    Jump to next open day
                  </button>
                )}
              </>
            ) : (
              openWindows.map((win) => (
                <button
                  key={win.startTime}
                  type="button"
                  onClick={() => onSelectFreeSlot(win.startTime)}
                  className="tabular-nums inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-border bg-subtle px-3 py-1 text-[13px] font-semibold text-primary-dark transition-colors hover:border-primary hover:bg-surface"
                >
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-success" />
                  <span>
                    {win.startTime}–{win.endTime}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Full-height natural schedule timeline */}
      <div className="rounded-[12px] border border-border bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex px-3 py-4 sm:px-4">
          <div
            className="relative w-12 shrink-0 select-none sm:w-14"
            style={{ height: `${totalHeightPx}px` }}
          >
            {Array.from({ length: Math.floor((closeMinutes - openMinutes) / 60) + 1 }).map(
              (_, idx) => {
                const mins = openMinutes + idx * 60;
                const topPx = ((mins - openMinutes) / SLOT_MINUTES) * SLOT_HEIGHT_PX;
                return (
                  <div
                    key={mins}
                    style={{ top: `${topPx}px` }}
                    className="tabular-nums absolute right-2 -translate-y-1/2 text-[12px] font-medium text-text-secondary sm:right-3"
                  >
                    {minutesToTime(mins)}
                  </div>
                );
              }
            )}
          </div>

          <div
            className="relative min-w-0 flex-1 rounded-[8px] border border-border bg-surface"
            style={{ height: `${totalHeightPx}px` }}
          >
            {slotRows.map((slot, index) => {
              const topPx = index * SLOT_HEIGHT_PX;
              const borderClass =
                index === 0
                  ? ''
                  : slot.isHourBoundary
                    ? 'border-t border-border'
                    : 'border-t border-dashed border-border/60';

              if (slot.isOccupied || slot.isPastSlot) {
                return (
                  <div
                    key={slot.label}
                    style={{ top: `${topPx}px`, height: `${SLOT_HEIGHT_PX}px` }}
                    className={`absolute inset-x-0 ${borderClass} ${
                      slot.isPastSlot && !slot.isOccupied ? 'bg-subtle/90' : ''
                    }`}
                  />
                );
              }

              return (
                <button
                  key={slot.label}
                  type="button"
                  onClick={() => onSelectFreeSlot(slot.label)}
                  aria-label={`Book starting at ${slot.label}`}
                  style={{ top: `${topPx}px`, height: `${SLOT_HEIGHT_PX}px` }}
                  className={`group absolute inset-x-0 flex cursor-pointer items-center gap-1.5 px-2.5 text-left text-[12px] font-medium text-text-secondary transition-colors hover:bg-primary/[0.06] hover:text-primary-dark sm:px-3 ${borderClass}`}
                >
                  {slot.isHourBoundary ? (
                    <span className="inline-flex items-center gap-1.5">
                      <PlusIcon size={12} className="shrink-0 text-primary" />
                      <span className="tabular-nums">Book {slot.label}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                      <PlusIcon size={12} className="shrink-0 text-primary" />
                      <span className="tabular-nums">Book {slot.label}</span>
                    </span>
                  )}
                </button>
              );
            })}

            {daySchedules.map((sched) => {
              const startMins = Math.max(openMinutes, timeToMinutes(sched.start));
              const endMins = Math.min(closeMinutes, timeToMinutes(sched.end));
              if (endMins <= startMins) return null;
              const topPx = ((startMins - openMinutes) / SLOT_MINUTES) * SLOT_HEIGHT_PX + 2;
              const heightPx = ((endMins - startMins) / SLOT_MINUTES) * SLOT_HEIGHT_PX - 4;

              return (
                <div
                  key={sched.id}
                  style={{ top: `${topPx}px`, height: `${heightPx}px` }}
                  className="pointer-events-none absolute inset-x-1.5 z-10 flex items-center justify-between gap-2 overflow-hidden rounded-[8px] border border-border border-l-[3px] border-l-accent bg-subtle px-2.5 py-0.5 sm:px-3"
                >
                  <div className="min-w-0 truncate text-[13px] font-semibold text-text-primary">
                    {sched.title}
                    <span className="tabular-nums ml-2 text-[12px] font-medium text-text-secondary">
                      {sched.start}–{sched.end}
                    </span>
                  </div>
                  <span className="hidden shrink-0 rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] font-semibold text-text-secondary sm:inline-block">
                    Class
                  </span>
                </div>
              );
            })}

            {dayBookings.map((booking) => {
              const startMins = Math.max(openMinutes, timeToMinutes(booking.startTime));
              const endMins = Math.min(closeMinutes, timeToMinutes(booking.endTime));
              if (endMins <= startMins) return null;
              const topPx = ((startMins - openMinutes) / SLOT_MINUTES) * SLOT_HEIGHT_PX + 2;
              const heightPx = ((endMins - startMins) / SLOT_MINUTES) * SLOT_HEIGHT_PX - 4;
              const past = isBookingPast(booking, now);
              const isBeingDragged =
                dragState?.activated && dragState.booking.id === booking.id;

              return (
                <div
                  key={booking.id}
                  data-testid={`timeline-booking-${booking.id}`}
                  onPointerDown={(e) => startDrag(e, booking)}
                  style={{ top: `${topPx}px`, height: `${heightPx}px` }}
                  className={`absolute inset-x-1.5 z-20 flex items-center justify-between gap-2 overflow-hidden rounded-[8px] px-2.5 py-0.5 shadow-[0_1px_3px_rgba(0,82,122,0.12)] sm:px-3 ${
                    isBeingDragged
                      ? 'border border-dashed border-primary bg-subtle opacity-45'
                      : past
                        ? 'border border-border bg-subtle text-text-secondary'
                        : 'touch-none cursor-grab border-2 border-primary bg-surface text-text-primary active:cursor-grabbing'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                    {!past && <GripVerticalIcon size={14} className="shrink-0 text-primary" />}
                    {!past && (
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 shrink-0 rounded-full bg-primary"
                      />
                    )}
                    <div className="min-w-0 truncate text-[13px]">
                      <span className="font-semibold text-primary-dark">Your booking</span>
                      <span className="mx-1.5 text-text-secondary">·</span>
                      <span className="text-text-primary">{booking.purpose}</span>
                      <span className="tabular-nums ml-2 text-[12px] text-text-secondary">
                        {booking.startTime}–{booking.endTime}
                      </span>
                    </div>
                  </div>

                  {!past && (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => onEditBooking(booking)}
                      className="shrink-0 rounded-[6px] border border-primary bg-surface px-2.5 py-0.5 text-[12px] font-semibold text-primary-dark transition-colors hover:bg-primary hover:text-text-inverse sm:py-1"
                    >
                      Edit time
                    </button>
                  )}
                </div>
              );
            })}

            {dragState?.activated && (
              <div
                style={{
                  top: `${
                    ((dragState.targetStartMinutes - openMinutes) / SLOT_MINUTES) * SLOT_HEIGHT_PX + 2
                  }px`,
                  height: `${(dragState.durationMinutes / SLOT_MINUTES) * SLOT_HEIGHT_PX - 4}px`,
                }}
                className={`pointer-events-none absolute inset-x-1.5 z-30 flex items-center justify-between gap-2 rounded-[8px] border-2 px-3 py-0.5 shadow-[0_4px_12px_rgba(0,0,0,0.08)] ${
                  dragValidation?.valid
                    ? 'border-primary bg-subtle text-primary-dark'
                    : 'border-danger bg-surface text-text-primary'
                }`}
              >
                <span className="tabular-nums text-[12px] font-semibold">
                  Drop: {minutesToTime(dragState.targetStartMinutes)}–
                  {minutesToTime(dragState.targetStartMinutes + dragState.durationMinutes)}
                </span>
                {dragValidation && !dragValidation.valid && (
                  <span className="truncate text-[12px] font-semibold text-danger">
                    {dragValidation.firstError}
                  </span>
                )}
              </div>
            )}

            {nowOffsetPx !== null && (
              <div
                aria-hidden="true"
                style={{ top: `${nowOffsetPx}px` }}
                className="pointer-events-none absolute inset-x-0 z-30 flex items-center"
              >
                <span className="-ml-1.5 h-2.5 w-2.5 rounded-full bg-accent" />
                <div className="h-[2px] flex-1 bg-accent" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
