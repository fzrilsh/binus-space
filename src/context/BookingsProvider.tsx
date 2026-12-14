import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { UserBooking } from '../types';
import { getBookingStartTimestamp, isBookingPast } from '../utils/dateTime';
import {
  BookingsContext,
  type BookingsContextValue,
  type CreateBookingPayload,
} from './bookingsContext';

const STORAGE_KEY = 'binusspace_bookings';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isUserBooking(value: unknown): value is UserBooking {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.roomId === 'number' &&
    typeof value.date === 'string' &&
    typeof value.startTime === 'string' &&
    typeof value.endTime === 'string' &&
    typeof value.attendees === 'number' &&
    typeof value.purpose === 'string' &&
    typeof value.createdAt === 'string'
  );
}

function loadStoredBookings(): UserBooking[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isUserBooking);
  } catch {
    return [];
  }
}

function generateBookingId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `bk-${crypto.randomUUID()}`;
  }
  return `bk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function BookingsProvider({ children }: { children: ReactNode }) {
  const [bookings, setBookings] = useState<UserBooking[]>(loadStoredBookings);
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }, [bookings]);

  const addBooking = useCallback((payload: CreateBookingPayload): UserBooking => {
    const nextBooking: UserBooking = {
      id: generateBookingId(),
      roomId: payload.roomId,
      date: payload.date,
      startTime: payload.startTime,
      endTime: payload.endTime,
      attendees: payload.attendees,
      purpose: payload.purpose.trim(),
      createdAt: new Date().toISOString(),
    };
    setBookings((prev) => [...prev, nextBooking]);
    return nextBooking;
  }, []);

  const updateBookingTime = useCallback(
    (bookingId: string, startTime: string, endTime: string): UserBooking | null => {
      let updated: UserBooking | null = null;
      setBookings((prev) =>
        prev.map((item) => {
          if (item.id !== bookingId) return item;
          updated = { ...item, startTime, endTime };
          return updated;
        })
      );
      return updated;
    },
    []
  );

  const cancelBooking = useCallback((bookingId: string): UserBooking | null => {
    let removed: UserBooking | null = null;
    setBookings((prev) => {
      const target = prev.find((item) => item.id === bookingId) ?? null;
      removed = target;
      return prev.filter((item) => item.id !== bookingId);
    });
    return removed;
  }, []);

  const { upcomingBookings, pastBookings } = useMemo(() => {
    const upcoming: UserBooking[] = [];
    const past: UserBooking[] = [];

    for (const booking of bookings) {
      if (isBookingPast(booking, now)) {
        past.push(booking);
      } else {
        upcoming.push(booking);
      }
    }

    upcoming.sort((a, b) => getBookingStartTimestamp(a) - getBookingStartTimestamp(b));
    past.sort((a, b) => getBookingStartTimestamp(b) - getBookingStartTimestamp(a));

    return { upcomingBookings: upcoming, pastBookings: past };
  }, [bookings, now]);

  const value = useMemo<BookingsContextValue>(
    () => ({
      bookings,
      upcomingBookings,
      pastBookings,
      upcomingCount: upcomingBookings.length,
      now,
      addBooking,
      updateBookingTime,
      cancelBooking,
    }),
    [bookings, upcomingBookings, pastBookings, now, addBooking, updateBookingTime, cancelBooking]
  );

  return <BookingsContext.Provider value={value}>{children}</BookingsContext.Provider>;
}
