import { describe, expect, it } from 'vitest';
import type { ClassSchedule, Room, UserBooking } from '../types';
import {
  formatMoveErrorToast,
  getAvailableEndTimes,
  getAvailableStartTimes,
  getRoomTodayAvailability,
  validateBooking,
} from './bookingValidation';

const roomA701: Room = {
  id: 701,
  code: 'A-701',
  name: 'Room A-701',
  building: 'Building A',
  floor: 7,
  type: 'classroom',
  capacity: 40,
  facilities: ['projector', 'whiteboard', 'ac'],
  openTime: '08:00',
  closeTime: '20:00',
};

const roomA702: Room = {
  id: 702,
  code: 'A-702',
  name: 'Room A-702',
  building: 'Building A',
  floor: 7,
  type: 'meeting',
  capacity: 30,
  facilities: ['projector', 'ac'],
  openTime: '08:00',
  closeTime: '20:00',
};

const allRooms = [roomA701, roomA702];

const schedules: ClassSchedule[] = [
  {
    id: 's-1',
    roomId: 701,
    dayOfWeek: 1, // Monday
    start: '08:00',
    end: '10:00',
    title: 'Web Programming',
  },
  {
    id: 's-2',
    roomId: 701,
    dayOfWeek: 1,
    start: '15:00',
    end: '17:00',
    title: 'Database Systems',
  },
];

// Monday, 16 Nov 2026 at 09:00 local time
const mockNow = new Date(2026, 10, 16, 9, 0, 0, 0);

describe('validateBooking', () => {
  it('accepts a valid 90-minute booking adjacent to a class schedule', () => {
    const result = validateBooking(
      {
        date: '2026-11-16',
        startTime: '10:00',
        endTime: '11:30',
        attendees: 6,
        purpose: 'Study group for final exam',
      },
      roomA701,
      allRooms,
      schedules,
      [],
      { now: mockNow }
    );

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual({});
  });

  it('rejects bookings on Sundays (Rule 1)', () => {
    const result = validateBooking(
      {
        date: '2026-11-22', // Sunday
        startTime: '10:00',
        endTime: '11:00',
        attendees: 5,
        purpose: 'Weekend study',
      },
      roomA701,
      allRooms,
      schedules,
      [],
      { now: mockNow }
    );

    expect(result.valid).toBe(false);
    expect(result.errors.date).toBe('This room is closed on Sundays.');
  });

  it('enforces 30-min multiples, min 30 min, and max 3 hours (Rule 2)', () => {
    const nonMultiple = validateBooking(
      {
        date: '2026-11-17',
        startTime: '10:15',
        endTime: '11:15',
        attendees: 5,
        purpose: 'Team sync',
      },
      roomA701,
      allRooms,
      schedules,
      [],
      { now: mockNow }
    );
    expect(nonMultiple.valid).toBe(false);
    expect(nonMultiple.errors.startTime).toBeDefined();

    const tooLong = validateBooking(
      {
        date: '2026-11-17',
        startTime: '10:00',
        endTime: '13:30',
        attendees: 5,
        purpose: 'Long workshop',
      },
      roomA701,
      allRooms,
      schedules,
      [],
      { now: mockNow }
    );
    expect(tooLong.valid).toBe(false);
    expect(tooLong.errors.endTime).toBe('Bookings can last at most 3 hours.');

    const exactThreeHours = validateBooking(
      {
        date: '2026-11-17',
        startTime: '10:00',
        endTime: '13:00',
        attendees: 5,
        purpose: 'Three hour sprint',
      },
      roomA701,
      allRooms,
      schedules,
      [],
      { now: mockNow }
    );
    expect(exactThreeHours.valid).toBe(true);
  });

  it('requires end time after start time and within room hours (Rule 3)', () => {
    const reversed = validateBooking(
      {
        date: '2026-11-17',
        startTime: '12:00',
        endTime: '11:00',
        attendees: 5,
        purpose: 'Meeting',
      },
      roomA701,
      allRooms,
      schedules,
      [],
      { now: mockNow }
    );
    expect(reversed.valid).toBe(false);
    expect(reversed.errors.endTime).toBe('End time must be after start time.');

    const outsideHours = validateBooking(
      {
        date: '2026-11-17',
        startTime: '19:00',
        endTime: '20:30',
        attendees: 5,
        purpose: 'Late study',
      },
      roomA701,
      allRooms,
      schedules,
      [],
      { now: mockNow }
    );
    expect(outsideHours.valid).toBe(false);
    expect(outsideHours.errors.time).toBe('Booking must be within opening hours (08:00–20:00).');
  });

  it('enforces today..+14 days window and current time on today (Rule 4)', () => {
    const pastDate = validateBooking(
      {
        date: '2026-11-15',
        startTime: '10:00',
        endTime: '11:00',
        attendees: 5,
        purpose: 'Past meeting',
      },
      roomA701,
      allRooms,
      schedules,
      [],
      { now: mockNow }
    );
    expect(pastDate.valid).toBe(false);
    expect(pastDate.errors.date).toBe("You can't book a date in the past.");

    const tooFar = validateBooking(
      {
        date: '2026-12-01', // +15 days from Nov 16
        startTime: '10:00',
        endTime: '11:00',
        attendees: 5,
        purpose: 'Future meeting',
      },
      roomA701,
      allRooms,
      schedules,
      [],
      { now: mockNow }
    );
    expect(tooFar.valid).toBe(false);
    expect(tooFar.errors.date).toBe('You can book up to 14 days ahead.');

    const exact14Days = validateBooking(
      {
        date: '2026-11-30', // +14 days
        startTime: '10:00',
        endTime: '11:00',
        attendees: 5,
        purpose: 'Valid 14th day',
      },
      roomA701,
      allRooms,
      schedules,
      [],
      { now: mockNow }
    );
    expect(exact14Days.valid).toBe(true);

    const pastTodayTime = validateBooking(
      {
        date: '2026-11-16',
        startTime: '09:00', // mockNow is 09:00, must be strictly after
        endTime: '10:00',
        attendees: 5,
        purpose: 'Too late',
      },
      roomA701,
      allRooms,
      schedules,
      [],
      { now: mockNow }
    );
    expect(pastTodayTime.valid).toBe(false);
    expect(pastTodayTime.errors.startTime).toBe('Start time must be after the current time.');
  });

  it('validates attendees between 1 and room capacity (Rule 5)', () => {
    const zero = validateBooking(
      {
        date: '2026-11-17',
        startTime: '10:00',
        endTime: '11:00',
        attendees: 0,
        purpose: 'Solo study',
      },
      roomA701,
      allRooms,
      schedules,
      [],
      { now: mockNow }
    );
    expect(zero.valid).toBe(false);
    expect(zero.errors.attendees).toBe('Enter at least 1 attendee.');

    const overCapacity = validateBooking(
      {
        date: '2026-11-17',
        startTime: '10:00',
        endTime: '11:00',
        attendees: 45,
        purpose: 'Big event',
      },
      roomA701,
      allRooms,
      schedules,
      [],
      { now: mockNow }
    );
    expect(overCapacity.valid).toBe(false);
    expect(overCapacity.errors.attendees).toBe('This room fits 40 people.');
  });

  it('prevents overlapping class schedules and allows adjacent bookings (Rule 6)', () => {
    const overlapClass = validateBooking(
      {
        date: '2026-11-16',
        startTime: '14:30',
        endTime: '16:00',
        attendees: 5,
        purpose: 'Club briefing',
      },
      roomA701,
      allRooms,
      schedules,
      [],
      { now: mockNow }
    );
    expect(overlapClass.valid).toBe(false);
    expect(overlapClass.errors.time).toBe('Overlaps Database Systems (15:00–17:00).');
    expect(formatMoveErrorToast(overlapClass.firstError ?? '')).toBe(
      "Can't move here: overlaps Database Systems (15:00–17:00)."
    );

    const existingSameRoom: UserBooking[] = [
      {
        id: 'bk-1',
        roomId: 701,
        date: '2026-11-16',
        startTime: '10:00',
        endTime: '11:00',
        attendees: 4,
        purpose: 'First session',
        createdAt: '2026-11-16T00:00:00Z',
      },
    ];

    const backToBack = validateBooking(
      {
        date: '2026-11-16',
        startTime: '11:00',
        endTime: '12:00',
        attendees: 4,
        purpose: 'Second session',
      },
      roomA701,
      allRooms,
      schedules,
      existingSameRoom,
      { now: mockNow }
    );
    expect(backToBack.valid).toBe(true);
  });

  it('prevents double-booking user across different rooms and excludes self when moving (Rule 7)', () => {
    const bookings: UserBooking[] = [
      {
        id: 'bk-other',
        roomId: 702,
        date: '2026-11-16',
        startTime: '13:00',
        endTime: '14:30',
        attendees: 8,
        purpose: 'Club meeting',
        createdAt: '2026-11-16T00:00:00Z',
      },
      {
        id: 'bk-self',
        roomId: 701,
        date: '2026-11-16',
        startTime: '11:00',
        endTime: '12:30',
        attendees: 4,
        purpose: 'Study group',
        createdAt: '2026-11-16T00:00:00Z',
      },
    ];

    const crossRoom = validateBooking(
      {
        date: '2026-11-16',
        startTime: '12:00',
        endTime: '13:30',
        attendees: 4,
        purpose: 'Study group',
      },
      roomA701,
      allRooms,
      schedules,
      bookings,
      { excludeBookingId: 'bk-self', now: mockNow }
    );
    expect(crossRoom.valid).toBe(false);
    expect(crossRoom.errors.time).toBe('You already have a booking in A-702 at this time.');

    const selfShift = validateBooking(
      {
        date: '2026-11-16',
        startTime: '11:30',
        endTime: '13:00',
        attendees: 4,
        purpose: 'Study group',
      },
      roomA701,
      allRooms,
      schedules,
      bookings,
      { excludeBookingId: 'bk-self', now: mockNow }
    );
    expect(selfShift.valid).toBe(true);
  });

  it('validates purpose length between 3 and 100 trimmed characters (Rule 8)', () => {
    const tooShort = validateBooking(
      {
        date: '2026-11-17',
        startTime: '10:00',
        endTime: '11:00',
        attendees: 4,
        purpose: 'ab',
      },
      roomA701,
      allRooms,
      schedules,
      [],
      { now: mockNow }
    );
    expect(tooShort.valid).toBe(false);
    expect(tooShort.errors.purpose).toBe('Add a purpose (3–100 characters).');

    const tooLong = validateBooking(
      {
        date: '2026-11-17',
        startTime: '10:00',
        endTime: '11:00',
        attendees: 4,
        purpose: 'x'.repeat(101),
      },
      roomA701,
      allRooms,
      schedules,
      [],
      { now: mockNow }
    );
    expect(tooLong.valid).toBe(false);
    expect(tooLong.errors.purpose).toBe('Add a purpose (3–100 characters).');
  });
});

describe('getAvailableStartTimes and getAvailableEndTimes', () => {
  it('filters out past times on today, class schedules, and existing user bookings', () => {
    const existingBookings: UserBooking[] = [
      {
        id: 'bk-other-room',
        roomId: 702,
        date: '2026-11-16',
        startTime: '12:00',
        endTime: '13:00',
        attendees: 4,
        purpose: 'Cross-room meeting',
        createdAt: '2026-11-16T00:00:00Z',
      },
    ];

    // Monday Nov 16 at 09:00: Web Programming 08:00-10:00, booking 12:00-13:00, Database Systems 15:00-17:00
    const starts = getAvailableStartTimes(
      '2026-11-16',
      roomA701,
      schedules,
      existingBookings,
      { now: mockNow }
    );

    expect(starts).not.toContain('08:00');
    expect(starts).not.toContain('09:30');
    expect(starts).toContain('10:00');
    expect(starts).toContain('11:30');
    expect(starts).not.toContain('12:00');
    expect(starts).not.toContain('12:30');
    expect(starts).toContain('13:00');
    expect(starts).not.toContain('15:00');
    expect(starts).not.toContain('16:30');
    expect(starts).toContain('17:00');
    expect(starts).toContain('19:30');
    expect(starts).not.toContain('20:00');
  });

  it('returns empty start times on Sunday', () => {
    expect(getAvailableStartTimes('2026-11-22', roomA701, schedules, [], { now: mockNow })).toEqual(
      []
    );
  });

  it('caps end times at 3 hours and stops at the next class or user booking', () => {
    // Tuesday Nov 17 has no classes in roomA701: 08:00 start -> 08:30..11:00 (max 3 hours)
    const openDayEnds = getAvailableEndTimes('2026-11-17', '08:00', roomA701, schedules, []);
    expect(openDayEnds).toEqual(['08:30', '09:00', '09:30', '10:00', '10:30', '11:00']);

    // Monday Nov 16 has Database Systems 15:00-17:00: starting at 14:00 stops cleanly at 15:00
    const beforeClassEnds = getAvailableEndTimes('2026-11-16', '14:00', roomA701, schedules, []);
    expect(beforeClassEnds).toEqual(['14:30', '15:00']);

    // Starting at 19:00 stops at room closeTime 20:00
    const beforeCloseEnds = getAvailableEndTimes('2026-11-17', '19:00', roomA701, schedules, []);
    expect(beforeCloseEnds).toEqual(['19:30', '20:00']);
  });
});

describe('getRoomTodayAvailability', () => {
  it('marks room closing soon instead of available when no 30-min bookable slots remain today', () => {
    // 19:44 on Monday Nov 16: roomA701 closes at 20:00 so last 30-min start (19:30) already passed
    const lateEvening = new Date(2026, 10, 16, 19, 44, 0, 0);
    const statusClosingSoon = getRoomTodayAvailability(roomA701, schedules, [], lateEvening);
    expect(statusClosingSoon.bookableToday).toBe(false);
    expect(statusClosingSoon.availableNow).toBe(false);
    expect(statusClosingSoon.pillText).toBe('Closing soon');

    // A room closing at 21:00 still has 20:00 and 20:30 bookable at 19:44
    const auditorium: Room = { ...roomA701, id: 201, openTime: '07:00', closeTime: '21:00' };
    const statusStillBookable = getRoomTodayAvailability(auditorium, schedules, [], lateEvening);
    expect(statusStillBookable.bookableToday).toBe(true);
    expect(statusStillBookable.availableNow).toBe(true);
    expect(statusStillBookable.pillText).toBe('Available · Next 20:00');
  });
});
