import { useId, useMemo, useState, type FormEvent } from 'react';
import { useBookings } from '../context/bookingsContext';
import { useToast } from '../context/toastContext';
import type { ClassSchedule, Room, UserBooking } from '../types';
import {
  getAvailableEndTimes,
  getAvailableStartTimes,
  validateBooking,
} from '../utils/bookingValidation';
import {
  formatShortDate,
  formatToastDate,
  minutesToTime,
  timeToMinutes,
} from '../utils/dateTime';
import { AlertCircleIcon, CloseIcon } from './Icons';
import { ModalDialog } from './ModalDialog';

interface EditTimeModalProps {
  open: boolean;
  onClose: () => void;
  booking: UserBooking;
  room: Room;
  allRooms: Room[];
  schedules: ClassSchedule[];
}

export function EditTimeModal({
  open,
  onClose,
  booking,
  room,
  allRooms,
  schedules,
}: EditTimeModalProps) {
  const titleId = useId();
  const { bookings, now, updateBookingTime } = useBookings();
  const { showToast } = useToast();

  const [startTime, setStartTime] = useState(booking.startTime);
  const [endTime, setEndTime] = useState(booking.endTime);

  const originalDuration =
    timeToMinutes(booking.endTime) - timeToMinutes(booking.startTime);

  const availableStartOptions = useMemo(
    () =>
      getAvailableStartTimes(booking.date, room, schedules, bookings, {
        excludeBookingId: booking.id,
        now,
      }),
    [booking.date, booking.id, room, schedules, bookings, now]
  );

  const availableEndOptions = useMemo(
    () =>
      getAvailableEndTimes(booking.date, startTime, room, schedules, bookings, {
        excludeBookingId: booking.id,
      }),
    [booking.date, booking.id, startTime, room, schedules, bookings]
  );

  const validation = useMemo(
    () =>
      validateBooking(
        {
          date: booking.date,
          startTime,
          endTime,
          attendees: booking.attendees,
          purpose: booking.purpose,
        },
        room,
        allRooms,
        schedules,
        bookings,
        {
          excludeBookingId: booking.id,
          now,
          skipPurposeAndAttendees: true,
        }
      ),
    [booking, startTime, endTime, room, allRooms, schedules, bookings, now]
  );

  const isUnchanged = startTime === booking.startTime && endTime === booking.endTime;
  const errorMessage =
    validation.errors.date ??
    validation.errors.time ??
    validation.errors.startTime ??
    validation.errors.endTime ??
    null;

  const handleStartChange = (nextStart: string) => {
    setStartTime(nextStart);
    const nextEnds = getAvailableEndTimes(booking.date, nextStart, room, schedules, bookings, {
      excludeBookingId: booking.id,
    });
    const startMins = timeToMinutes(nextStart);
    const preferredEnd =
      !Number.isNaN(startMins) && originalDuration >= 30
        ? minutesToTime(startMins + originalDuration)
        : '';

    if (preferredEnd && nextEnds.includes(preferredEnd)) {
      setEndTime(preferredEnd);
    } else if (nextEnds.length > 0) {
      setEndTime(nextEnds[nextEnds.length - 1] ?? '');
    } else {
      setEndTime('');
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!validation.valid || isUnchanged) return;

    updateBookingTime(booking.id, startTime, endTime);
    showToast(
      'Booking moved',
      'success',
      6500,
      `${room.name} · ${formatToastDate(booking.date)}, ${startTime}–${endTime}`
    );
    onClose();
  };

  return (
    <ModalDialog open={open} onClose={onClose} titleId={titleId} widthClassName="w-full max-w-[440px]">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h1 id={titleId} className="font-display text-[22px] leading-[1.25] text-text-primary">
            Edit booking time
          </h1>
          <p className="mt-1 text-[13px] text-text-secondary">
            {room.name} · {formatShortDate(booking.date)} · {booking.purpose}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close edit time modal"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-border bg-surface text-text-secondary hover:bg-subtle"
        >
          <CloseIcon size={15} />
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="edit-start-time"
              className="mb-1.5 block text-[13px] font-semibold text-text-primary"
            >
              Start time
            </label>
            <select
              id="edit-start-time"
              autoFocus
              value={startTime}
              aria-invalid={errorMessage ? 'true' : 'false'}
              aria-describedby={errorMessage ? 'edit-time-error' : undefined}
              onChange={(e) => handleStartChange(e.target.value)}
              className={`tabular-nums h-11 w-full rounded-[8px] border bg-surface px-3 text-[14px] text-text-primary sm:h-10 ${
                errorMessage ? 'border-danger' : 'border-border'
              }`}
            >
              {availableStartOptions.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="edit-end-time"
              className="mb-1.5 block text-[13px] font-semibold text-text-primary"
            >
              End time
            </label>
            <select
              id="edit-end-time"
              value={endTime}
              aria-invalid={errorMessage ? 'true' : 'false'}
              aria-describedby={errorMessage ? 'edit-time-error' : undefined}
              onChange={(e) => setEndTime(e.target.value)}
              className={`tabular-nums h-11 w-full rounded-[8px] border bg-surface px-3 text-[14px] text-text-primary sm:h-10 ${
                errorMessage ? 'border-danger' : 'border-border'
              }`}
            >
              {availableEndOptions.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </div>
        </div>

        {errorMessage && (
          <p id="edit-time-error" className="flex items-center gap-1.5 text-[13px] font-medium text-danger">
            <AlertCircleIcon size={14} className="shrink-0 text-danger" />
            <span>{errorMessage}</span>
          </p>
        )}

        <div className="mt-1 flex items-center justify-end gap-2.5 border-t border-border pt-4">
          <button
            type="button"
            onClick={onClose}
            className="h-11 rounded-[8px] border border-border bg-surface px-4 text-[14px] font-semibold text-text-primary hover:bg-subtle sm:h-10"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!validation.valid || isUnchanged}
            className="h-11 rounded-[8px] bg-accent px-5 text-[14px] font-semibold text-text-inverse transition-colors hover:bg-accent-dark disabled:bg-border disabled:text-text-secondary sm:h-10"
          >
            Save changes
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
