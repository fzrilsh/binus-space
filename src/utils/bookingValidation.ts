import type {
  BookingValidationErrors,
  BookingValidationInput,
  BookingValidationResult,
  ClassSchedule,
  Room,
  UserBooking,
} from '../types';
import {
  diffDays,
  formatLocalDate,
  getDayOfWeek,
  isSunday,
  isValidDateString,
  minutesToTime,
  timeToMinutes,
} from './dateTime';

export interface ValidateBookingOptions {
  excludeBookingId?: string;
  now?: Date;
  skipPurposeAndAttendees?: boolean;
}

const MIN_DURATION_MINUTES = 30;
const MAX_DURATION_MINUTES = 180;
const MAX_ADVANCE_DAYS = 14;

export function timesOverlap(startA: number, endA: number, startB: number, endB: number): boolean {
  return startA < endB && startB < endA;
}

export function validateBooking(
  input: BookingValidationInput,
  room: Room,
  allRooms: Room[],
  schedules: ClassSchedule[],
  existingBookings: UserBooking[],
  options: ValidateBookingOptions = {}
): BookingValidationResult {
  const { excludeBookingId, now = new Date(), skipPurposeAndAttendees = false } = options;
  const errors: BookingValidationErrors = {};

  const todayStr = formatLocalDate(now);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  // Rule 1 & Rule 4: Date validity, 14-day window, and Sunday closure
  if (!input.date || !isValidDateString(input.date)) {
    errors.date = 'Select a valid date.';
  } else {
    const deltaDays = diffDays(todayStr, input.date);
    if (deltaDays < 0) {
      errors.date = "You can't book a date in the past.";
    } else if (deltaDays > MAX_ADVANCE_DAYS) {
      errors.date = 'You can book up to 14 days ahead.';
    } else if (isSunday(input.date)) {
      errors.date = 'This room is closed on Sundays.';
    }
  }

  // Rule 2 & Rule 3: Time multiples, ordering, duration, and room open hours
  const openMinutes = timeToMinutes(room.openTime);
  const closeMinutes = timeToMinutes(room.closeTime);
  const startMinutes = timeToMinutes(input.startTime);
  const endMinutes = timeToMinutes(input.endTime);

  if (!input.startTime || Number.isNaN(startMinutes)) {
    errors.startTime = 'Select a start time.';
  } else if (startMinutes % 30 !== 0) {
    errors.startTime = 'Times must be in 30-minute intervals.';
  }

  if (!input.endTime || Number.isNaN(endMinutes)) {
    errors.endTime = 'Select an end time.';
  } else if (endMinutes % 30 !== 0) {
    errors.endTime = 'Times must be in 30-minute intervals.';
  }

  if (!errors.startTime && !errors.endTime) {
    if (startMinutes < openMinutes || endMinutes > closeMinutes) {
      errors.time = `Booking must be within opening hours (${room.openTime}–${room.closeTime}).`;
    } else if (endMinutes <= startMinutes) {
      errors.endTime = 'End time must be after start time.';
    } else {
      const duration = endMinutes - startMinutes;
      if (duration < MIN_DURATION_MINUTES) {
        errors.endTime = 'Bookings must last at least 30 minutes.';
      } else if (duration > MAX_DURATION_MINUTES) {
        errors.endTime = 'Bookings can last at most 3 hours.';
      }
    }
  }

  // Rule 4 (today time check): start time must be strictly after current time
  if (!errors.date && !errors.startTime && input.date === todayStr) {
    if (startMinutes <= currentMinutes) {
      errors.startTime = 'Start time must be after the current time.';
    }
  }

  // Rule 6 & Rule 7: Schedule conflicts and user booking overlaps
  if (
    !errors.date &&
    !errors.startTime &&
    !errors.endTime &&
    !errors.time
  ) {
    const dayOfWeek = getDayOfWeek(input.date);
    const roomSchedules = schedules.filter(
      (s) => s.roomId === room.id && s.dayOfWeek === dayOfWeek
    );

    for (const schedule of roomSchedules) {
      const schedStart = timeToMinutes(schedule.start);
      const schedEnd = timeToMinutes(schedule.end);
      if (timesOverlap(startMinutes, endMinutes, schedStart, schedEnd)) {
        errors.time = `Overlaps ${schedule.title} (${schedule.start}–${schedule.end}).`;
        break;
      }
    }

    if (!errors.time) {
      const sameDateBookings = existingBookings.filter(
        (b) => b.id !== excludeBookingId && b.date === input.date
      );

      // Rule 6: same room overlap check first
      for (const booking of sameDateBookings) {
        if (booking.roomId !== room.id) continue;
        const bStart = timeToMinutes(booking.startTime);
        const bEnd = timeToMinutes(booking.endTime);
        if (timesOverlap(startMinutes, endMinutes, bStart, bEnd)) {
          errors.time = `Overlaps your booking (${booking.startTime}–${booking.endTime}).`;
          break;
        }
      }

      // Rule 7: cross-room overlap check
      if (!errors.time) {
        for (const booking of sameDateBookings) {
          if (booking.roomId === room.id) continue;
          const bStart = timeToMinutes(booking.startTime);
          const bEnd = timeToMinutes(booking.endTime);
          if (timesOverlap(startMinutes, endMinutes, bStart, bEnd)) {
            const otherRoom = allRooms.find((r) => r.id === booking.roomId);
            const roomLabel = otherRoom ? otherRoom.code : `Room ${booking.roomId}`;
            errors.time = `You already have a booking in ${roomLabel} at this time.`;
            break;
          }
        }
      }
    }
  }

  if (!skipPurposeAndAttendees) {
    // Rule 5: Attendees
    const numericAttendees =
      typeof input.attendees === 'number'
        ? input.attendees
        : input.attendees.trim() === ''
          ? Number.NaN
          : Number(input.attendees);

    if (
      Number.isNaN(numericAttendees) ||
      !Number.isInteger(numericAttendees) ||
      numericAttendees < 1
    ) {
      errors.attendees = 'Enter at least 1 attendee.';
    } else if (numericAttendees > room.capacity) {
      errors.attendees = `This room fits ${room.capacity} people.`;
    }

    // Rule 8: Purpose (3 to 100 chars)
    const trimmedPurpose = input.purpose.trim();
    if (trimmedPurpose.length < 3 || trimmedPurpose.length > 100) {
      errors.purpose = 'Add a purpose (3–100 characters).';
    }
  }

  const orderedErrors = [
    errors.date,
    errors.time,
    errors.startTime,
    errors.endTime,
    errors.attendees,
    errors.purpose,
  ].filter((msg): msg is string => Boolean(msg));

  return {
    valid: orderedErrors.length === 0,
    errors,
    firstError: orderedErrors[0] ?? null,
  };
}

export function formatMoveErrorToast(reason: string): string {
  if (!reason) return "Can't move booking to this time.";
  const lowered = reason.charAt(0).toLowerCase() + reason.slice(1);
  return `Can't move here: ${lowered}`;
}

export interface AvailableTimeOptions {
  excludeBookingId?: string;
  now?: Date;
}

function getBusyIntervalsForDate(
  date: string,
  room: Room,
  schedules: ClassSchedule[],
  existingBookings: UserBooking[],
  excludeBookingId?: string
): { start: number; end: number }[] {
  const dayOfWeek = getDayOfWeek(date);
  const intervals: { start: number; end: number }[] = [];

  for (const sched of schedules) {
    if (sched.roomId !== room.id || sched.dayOfWeek !== dayOfWeek) continue;
    const start = timeToMinutes(sched.start);
    const end = timeToMinutes(sched.end);
    if (!Number.isNaN(start) && !Number.isNaN(end)) {
      intervals.push({ start, end });
    }
  }

  for (const booking of existingBookings) {
    if (booking.id === excludeBookingId || booking.date !== date) continue;
    const start = timeToMinutes(booking.startTime);
    const end = timeToMinutes(booking.endTime);
    if (!Number.isNaN(start) && !Number.isNaN(end)) {
      intervals.push({ start, end });
    }
  }

  return intervals;
}

export function getAvailableStartTimes(
  date: string,
  room: Room,
  schedules: ClassSchedule[],
  existingBookings: UserBooking[],
  options: AvailableTimeOptions = {}
): string[] {
  const { excludeBookingId, now = new Date() } = options;
  if (!date || !isValidDateString(date) || isSunday(date)) return [];

  const todayStr = formatLocalDate(now);
  const deltaDays = diffDays(todayStr, date);
  if (deltaDays < 0 || deltaDays > MAX_ADVANCE_DAYS) return [];

  const openMinutes = timeToMinutes(room.openTime);
  const closeMinutes = timeToMinutes(room.closeTime);
  if (Number.isNaN(openMinutes) || Number.isNaN(closeMinutes)) return [];

  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const isToday = date === todayStr;
  const busy = getBusyIntervalsForDate(date, room, schedules, existingBookings, excludeBookingId);

  const available: string[] = [];
  for (let start = openMinutes; start <= closeMinutes - MIN_DURATION_MINUTES; start += 30) {
    if (isToday && start <= currentMinutes) continue;
    const slotEnd = start + MIN_DURATION_MINUTES;
    const blocked = busy.some((interval) =>
      timesOverlap(start, slotEnd, interval.start, interval.end)
    );
    if (!blocked) {
      available.push(minutesToTime(start));
    }
  }
  return available;
}

export function getAvailableEndTimes(
  date: string,
  startTime: string,
  room: Room,
  schedules: ClassSchedule[],
  existingBookings: UserBooking[],
  options: Pick<AvailableTimeOptions, 'excludeBookingId'> = {}
): string[] {
  if (!date || !isValidDateString(date) || isSunday(date) || !startTime) return [];
  const startMinutes = timeToMinutes(startTime);
  const openMinutes = timeToMinutes(room.openTime);
  const closeMinutes = timeToMinutes(room.closeTime);
  if (
    Number.isNaN(startMinutes) ||
    Number.isNaN(openMinutes) ||
    Number.isNaN(closeMinutes) ||
    startMinutes < openMinutes
  ) {
    return [];
  }

  const busy = getBusyIntervalsForDate(
    date,
    room,
    schedules,
    existingBookings,
    options.excludeBookingId
  );

  // Stop at the earliest busy interval starting at or after startMinutes, capped at 3 hours
  let ceiling = Math.min(closeMinutes, startMinutes + MAX_DURATION_MINUTES);
  for (const interval of busy) {
    if (interval.end > startMinutes && interval.start < ceiling) {
      ceiling = Math.min(ceiling, Math.max(startMinutes, interval.start));
    }
  }

  const ends: string[] = [];
  for (let end = startMinutes + MIN_DURATION_MINUTES; end <= ceiling; end += 30) {
    ends.push(minutesToTime(end));
  }
  return ends;
}

export interface RoomTodayAvailability {
  bookableToday: boolean;
  availableNow: boolean;
  pillText: string;
  tone: 'open' | 'busy' | 'booked' | 'closed';
  todaySummary: string;
  nextBookableSlot: string | null;
}

export function getRoomTodayAvailability(
  room: Room,
  schedules: ClassSchedule[],
  userBookings: UserBooking[],
  now: Date = new Date()
): RoomTodayAvailability {
  const todayStr = formatLocalDate(now);
  if (isSunday(todayStr)) {
    return {
      bookableToday: false,
      availableNow: false,
      pillText: 'Closed today',
      tone: 'closed',
      todaySummary: 'Closed on Sundays · Open Mon–Sat',
      nextBookableSlot: null,
    };
  }

  const openMinutes = timeToMinutes(room.openTime);
  const closeMinutes = timeToMinutes(room.closeTime);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const dayOfWeek = now.getDay();

  const remainingStarts = getAvailableStartTimes(todayStr, room, schedules, userBookings, { now });
  const nextBookableSlot = remainingStarts[0] ?? null;

  const todayClasses = schedules.filter(
    (s) => s.roomId === room.id && s.dayOfWeek === dayOfWeek
  );
  const todayBookings = userBookings.filter(
    (b) => b.roomId === room.id && b.date === todayStr
  );

  const occupied = [
    ...todayClasses.map((s) => ({
      start: timeToMinutes(s.start),
      end: timeToMinutes(s.end),
      kind: 'class' as const,
    })),
    ...todayBookings.map((b) => ({
      start: timeToMinutes(b.startTime),
      end: timeToMinutes(b.endTime),
      kind: 'booking' as const,
    })),
  ].sort((a, b) => a.start - b.start);

  const classCountText =
    todayClasses.length === 0
      ? 'No classes today'
      : todayClasses.length === 1
        ? '1 class today'
        : `${todayClasses.length} classes today`;

  if (currentMinutes >= closeMinutes) {
    return {
      bookableToday: false,
      availableNow: false,
      pillText: 'Closed for today',
      tone: 'closed',
      todaySummary: 'Closed for today · Book from tomorrow',
      nextBookableSlot: null,
    };
  }

  if (remainingStarts.length === 0) {
    const nearClosing = currentMinutes >= closeMinutes - MIN_DURATION_MINUTES;
    return {
      bookableToday: false,
      availableNow: false,
      pillText: nearClosing ? 'Closing soon' : 'Fully booked today',
      tone: nearClosing ? 'closed' : 'busy',
      todaySummary: 'No bookable slots left today · Book from tomorrow',
      nextBookableSlot: null,
    };
  }

  const remainingHours = Math.round((remainingStarts.length * 0.5) * 10) / 10;
  const todaySummary = `${classCountText} · ${remainingHours}h left today`;

  if (currentMinutes < openMinutes) {
    return {
      bookableToday: true,
      availableNow: false,
      pillText: `Opens ${room.openTime}`,
      tone: 'closed',
      todaySummary,
      nextBookableSlot,
    };
  }

  const active = occupied.find(
    (seg) => currentMinutes >= seg.start && currentMinutes < seg.end
  );
  if (active) {
    return {
      bookableToday: true,
      availableNow: false,
      pillText:
        active.kind === 'booking'
          ? `Your booking · Until ${minutesToTime(active.end)}`
          : `In class · Free ${minutesToTime(active.end)}`,
      tone: active.kind === 'booking' ? 'booked' : 'busy',
      todaySummary,
      nextBookableSlot,
    };
  }

  return {
    bookableToday: true,
    availableNow: true,
    pillText: nextBookableSlot ? `Available · Next ${nextBookableSlot}` : 'Available now',
    tone: 'open',
    todaySummary,
    nextBookableSlot,
  };
}
