import { createContext, useContext } from 'react';
import type { UserBooking } from '../types';

export interface CreateBookingPayload {
  roomId: number;
  date: string;
  startTime: string;
  endTime: string;
  attendees: number;
  purpose: string;
}

export interface BookingsContextValue {
  bookings: UserBooking[];
  upcomingBookings: UserBooking[];
  pastBookings: UserBooking[];
  upcomingCount: number;
  now: Date;
  addBooking: (payload: CreateBookingPayload) => UserBooking;
  updateBookingTime: (bookingId: string, startTime: string, endTime: string) => UserBooking | null;
  cancelBooking: (bookingId: string) => UserBooking | null;
}

export const BookingsContext = createContext<BookingsContextValue | null>(null);

export function useBookings(): BookingsContextValue {
  const ctx = useContext(BookingsContext);
  if (!ctx) {
    throw new Error('useBookings must be used within a BookingsProvider');
  }
  return ctx;
}
