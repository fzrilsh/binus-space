import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { useBookings } from '../context/bookingsContext';
import { useToast } from '../context/toastContext';
import type { ClassSchedule, Room } from '../types';
import {
  getAvailableEndTimes,
  getAvailableStartTimes,
  validateBooking,
} from '../utils/bookingValidation';
import {
  addDays,
  formatLocalDate,
  formatShortDate,
  formatToastDate,
  isValidDateString,
  timeToMinutes,
} from '../utils/dateTime';
import { AlertCircleIcon, CloseIcon } from './Icons';
import { ModalDialog } from './ModalDialog';

interface BookingModalProps {
  open: boolean;
  onClose: () => void;
  room: Room;
  allRooms: Room[];
  schedules: ClassSchedule[];
  initialDate: string;
  initialStartTime?: string;
}

type FieldKey = 'date' | 'startTime' | 'endTime' | 'attendees' | 'purpose';

function formatDurationLabel(startTime: string, endTime: string): string | null {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return null;
  const diff = end - start;
  const hours = Math.floor(diff / 60);
  const mins = diff % 60;
  if (hours === 0) return `${mins} min`;
  if (mins === 0) return hours === 1 ? '1 hr' : `${hours} hrs`;
  return `${hours} hr ${mins} min`;
}

export function BookingModal({
  open,
  onClose,
  room,
  allRooms,
  schedules,
  initialDate,
  initialStartTime = '',
}: BookingModalProps) {
  const titleId = useId();
  const { bookings, now, addBooking } = useBookings();
  const { showToast } = useToast();

  const todayStr = formatLocalDate(now);
  const maxDateStr = addDays(todayStr, 14);

  const [date, setDate] = useState(initialDate);
  const [startTime, setStartTime] = useState(initialStartTime);
  const [endTime, setEndTime] = useState('');
  const [attendees, setAttendees] = useState('');
  const [purpose, setPurpose] = useState('');
  const [focusedField, setFocusedField] = useState<FieldKey | null>(null);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [touched, setTouched] = useState<Record<FieldKey, boolean>>({
    date: false,
    startTime: Boolean(initialStartTime),
    endTime: false,
    attendees: false,
    purpose: false,
  });

  const dateRef = useRef<HTMLInputElement | null>(null);
  const startRef = useRef<HTMLSelectElement | null>(null);
  const endRef = useRef<HTMLSelectElement | null>(null);
  const attendeesRef = useRef<HTMLInputElement | null>(null);
  const purposeRef = useRef<HTMLInputElement | null>(null);

  const availableStartOptions = useMemo(
    () => getAvailableStartTimes(date, room, schedules, bookings, { now }),
    [date, room, schedules, bookings, now]
  );

  const availableEndOptions = useMemo(
    () => getAvailableEndTimes(date, startTime, room, schedules, bookings),
    [date, startTime, room, schedules, bookings]
  );

  const validation = useMemo(
    () =>
      validateBooking(
        { date, startTime, endTime, attendees, purpose },
        room,
        allRooms,
        schedules,
        bookings,
        { now }
      ),
    [date, startTime, endTime, attendees, purpose, room, allRooms, schedules, bookings, now]
  );

  const showDateError =
    (submitAttempted || touched.date) && Boolean(validation.errors.date);
  const showStartError =
    (submitAttempted || touched.startTime) && Boolean(validation.errors.startTime);
  const showEndError =
    (submitAttempted || touched.endTime) && Boolean(validation.errors.endTime);
  const showTimeBannerError =
    (submitAttempted || (touched.startTime && touched.endTime)) &&
    Boolean(validation.errors.time);
  const showAttendeesError =
    (submitAttempted || (touched.attendees && focusedField !== 'attendees')) &&
    Boolean(validation.errors.attendees);
  const showPurposeError =
    (submitAttempted || (touched.purpose && focusedField !== 'purpose')) &&
    Boolean(validation.errors.purpose);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitAttempted(true);
    setTouched({
      date: true,
      startTime: true,
      endTime: true,
      attendees: true,
      purpose: true,
    });

    if (!validation.valid) {
      if (validation.errors.date) dateRef.current?.focus();
      else if (validation.errors.startTime || validation.errors.time) startRef.current?.focus();
      else if (validation.errors.endTime) endRef.current?.focus();
      else if (validation.errors.attendees) attendeesRef.current?.focus();
      else if (validation.errors.purpose) purposeRef.current?.focus();
      return;
    }

    const numericAttendees = Number(attendees);
    addBooking({
      roomId: room.id,
      date,
      startTime,
      endTime,
      attendees: numericAttendees,
      purpose: purpose.trim(),
    });

    showToast(
      `${room.name} booked`,
      'success',
      6500,
      `${formatToastDate(date)} · ${startTime}–${endTime}`
    );
    onClose();
  };

  const handleDateChange = (nextDate: string) => {
    setDate(nextDate);
    setTouched((prev) => ({ ...prev, date: true }));

    const nextAvailableStarts = getAvailableStartTimes(nextDate, room, schedules, bookings, {
      now,
    });
    if (startTime && !nextAvailableStarts.includes(startTime)) {
      setStartTime('');
      setEndTime('');
    } else if (startTime && endTime) {
      const nextAvailableEnds = getAvailableEndTimes(nextDate, startTime, room, schedules, bookings);
      if (!nextAvailableEnds.includes(endTime)) {
        setEndTime('');
      }
    }
  };

  const handleStartChange = (nextStart: string) => {
    setStartTime(nextStart);
    setTouched((prev) => ({ ...prev, startTime: true }));
    if (!nextStart) {
      setEndTime('');
      return;
    }
    const nextEnds = getAvailableEndTimes(date, nextStart, room, schedules, bookings);
    if (endTime && !nextEnds.includes(endTime)) {
      setEndTime('');
    }
  };

  const purposeLength = purpose.trim().length;
  const durationLabel = formatDurationLabel(startTime, endTime);
  const hasTimeIssue = Boolean(
    validation.errors.date ||
      validation.errors.startTime ||
      validation.errors.endTime ||
      validation.errors.time
  );

  return (
    <ModalDialog open={open} onClose={onClose} titleId={titleId} widthClassName="w-full max-w-[490px]">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h1 id={titleId} className="font-display text-[22px] leading-[1.25] text-text-primary sm:text-[24px]">
            Book {room.name}
          </h1>
          <p className="mt-1 text-[13px] text-text-secondary">
            {room.building} · Up to {room.capacity} people · Open {room.openTime}–{room.closeTime}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden text-[12px] text-text-secondary sm:inline">Esc to close</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking form"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-border bg-surface text-text-secondary hover:bg-subtle"
          >
            <CloseIcon size={15} />
          </button>
        </div>
      </div>

      {startTime && endTime && isValidDateString(date) && (
        <div
          className={`mb-4 rounded-[10px] border px-3.5 py-2.5 text-[13px] font-medium ${
            hasTimeIssue
              ? 'border-danger bg-surface text-text-primary'
              : 'border-primary bg-subtle text-primary-dark'
          }`}
        >
          <span>{formatShortDate(date)}</span>
          <span className="mx-1.5 text-text-secondary">·</span>
          <span className="tabular-nums font-semibold">
            {startTime}–{endTime}
          </span>
          {durationLabel && (
            <>
              <span className="mx-1.5 text-text-secondary">·</span>
              <span>{durationLabel}</span>
            </>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div>
          <label htmlFor="booking-date" className="mb-1 block text-[13px] font-semibold text-text-primary">
            Date
          </label>
          <p className="mb-1.5 text-[12px] text-text-secondary">
            Monday to Saturday, up to 14 days ahead
          </p>
          <input
            ref={dateRef}
            id="booking-date"
            type="date"
            value={date}
            min={todayStr}
            max={maxDateStr}
            autoFocus={!initialStartTime}
            aria-invalid={showDateError ? 'true' : 'false'}
            aria-describedby={showDateError ? 'booking-date-error' : undefined}
            onChange={(e) => handleDateChange(e.target.value)}
            onBlur={() => setTouched((prev) => ({ ...prev, date: true }))}
            className={`h-11 w-full rounded-[8px] border bg-surface px-3 text-[14px] text-text-primary sm:h-10 ${
              showDateError ? 'border-danger' : 'border-border'
            }`}
          />
          {showDateError && (
            <FieldError id="booking-date-error" message={validation.errors.date} />
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-text-primary">Time slot</span>
            <span className="text-[12px] text-text-secondary">Available slots · Max 3 hours</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="booking-start"
                className="mb-1 block text-[12px] font-medium text-text-secondary"
              >
                Start time
              </label>
              <select
                ref={startRef}
                id="booking-start"
                value={startTime}
                disabled={availableStartOptions.length === 0}
                aria-invalid={showStartError || showTimeBannerError ? 'true' : 'false'}
                aria-describedby={
                  showStartError
                    ? 'booking-start-error'
                    : showTimeBannerError
                      ? 'booking-time-error'
                      : undefined
                }
                onChange={(e) => handleStartChange(e.target.value)}
                onBlur={() => setTouched((prev) => ({ ...prev, startTime: true }))}
                className={`tabular-nums h-11 w-full rounded-[8px] border bg-surface px-3 text-[14px] text-text-primary disabled:bg-subtle disabled:text-text-secondary sm:h-10 ${
                  showStartError || showTimeBannerError ? 'border-danger' : 'border-border'
                }`}
              >
                <option value="">
                  {availableStartOptions.length === 0 ? 'No available times' : 'Select start'}
                </option>
                {availableStartOptions.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
              {showStartError && (
                <FieldError id="booking-start-error" message={validation.errors.startTime} />
              )}
            </div>

            <div>
              <label
                htmlFor="booking-end"
                className="mb-1 block text-[12px] font-medium text-text-secondary"
              >
                End time
              </label>
              <select
                ref={endRef}
                id="booking-end"
                value={endTime}
                disabled={!startTime || availableEndOptions.length === 0}
                autoFocus={Boolean(initialStartTime)}
                aria-invalid={showEndError || showTimeBannerError ? 'true' : 'false'}
                aria-describedby={
                  showEndError
                    ? 'booking-end-error'
                    : showTimeBannerError
                      ? 'booking-time-error'
                      : undefined
                }
                onChange={(e) => {
                  setEndTime(e.target.value);
                  setTouched((prev) => ({ ...prev, endTime: true }));
                }}
                onBlur={() => setTouched((prev) => ({ ...prev, endTime: true }))}
                className={`tabular-nums h-11 w-full rounded-[8px] border bg-surface px-3 text-[14px] text-text-primary disabled:bg-subtle disabled:text-text-secondary sm:h-10 ${
                  showEndError || showTimeBannerError ? 'border-danger' : 'border-border'
                }`}
              >
                <option value="">
                  {!startTime ? 'Select start first' : 'Select end'}
                </option>
                {availableEndOptions.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
              {showEndError && (
                <FieldError id="booking-end-error" message={validation.errors.endTime} />
              )}
            </div>
          </div>

          {showTimeBannerError && (
            <FieldError id="booking-time-error" message={validation.errors.time} />
          )}
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label htmlFor="booking-attendees" className="text-[13px] font-semibold text-text-primary">
              Attendees
            </label>
            <span className="text-[12px] text-text-secondary">Max {room.capacity} people</span>
          </div>
          <input
            ref={attendeesRef}
            id="booking-attendees"
            type="number"
            min={1}
            max={room.capacity}
            value={attendees}
            placeholder={`1–${room.capacity}`}
            aria-invalid={showAttendeesError ? 'true' : 'false'}
            aria-describedby={showAttendeesError ? 'booking-attendees-error' : undefined}
            onFocus={() => setFocusedField('attendees')}
            onChange={(e) => setAttendees(e.target.value)}
            onBlur={() => {
              setFocusedField(null);
              setTouched((prev) => ({ ...prev, attendees: true }));
            }}
            className={`h-11 w-full rounded-[8px] border bg-surface px-3 text-[14px] text-text-primary placeholder:text-text-secondary sm:h-10 ${
              showAttendeesError ? 'border-danger' : 'border-border'
            }`}
          />
          {showAttendeesError && (
            <FieldError id="booking-attendees-error" message={validation.errors.attendees} />
          )}
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label htmlFor="booking-purpose" className="text-[13px] font-semibold text-text-primary">
              Purpose
            </label>
            <span className="tabular-nums text-[12px] text-text-secondary">{purposeLength}/100</span>
          </div>
          <input
            ref={purposeRef}
            id="booking-purpose"
            type="text"
            value={purpose}
            maxLength={120}
            placeholder="e.g. Study group for final exam"
            aria-invalid={showPurposeError ? 'true' : 'false'}
            aria-describedby={showPurposeError ? 'booking-purpose-error' : undefined}
            onFocus={() => setFocusedField('purpose')}
            onChange={(e) => setPurpose(e.target.value)}
            onBlur={() => {
              setFocusedField(null);
              setTouched((prev) => ({ ...prev, purpose: true }));
            }}
            className={`h-11 w-full rounded-[8px] border bg-surface px-3 text-[14px] text-text-primary placeholder:text-text-secondary sm:h-10 ${
              showPurposeError ? 'border-danger' : 'border-border'
            }`}
          />
          {showPurposeError && (
            <FieldError id="booking-purpose-error" message={validation.errors.purpose} />
          )}
        </div>

        <div className="mt-2 flex items-center justify-end gap-2.5 border-t border-border pt-4">
          <button
            type="button"
            onClick={onClose}
            className="h-11 rounded-[8px] border border-border bg-surface px-4 text-[14px] font-semibold text-text-primary hover:bg-subtle sm:h-10"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!validation.valid}
            className="h-11 rounded-[8px] bg-accent px-5 text-[14px] font-semibold text-text-inverse transition-colors hover:bg-accent-dark disabled:bg-border disabled:text-text-secondary sm:h-10"
          >
            Confirm
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-danger">
      <AlertCircleIcon size={14} className="shrink-0 text-danger" />
      <span>{message}</span>
    </p>
  );
}
