export type RoomType = 'classroom' | 'lab' | 'meeting' | 'auditorium';

export interface Room {
  id: number;
  code: string;
  name: string;
  building: string;
  floor: number;
  type: RoomType;
  capacity: number;
  facilities: string[];
  openTime: string;
  closeTime: string;
}

export interface ClassSchedule {
  id: string;
  roomId: number;
  dayOfWeek: number;
  start: string;
  end: string;
  title: string;
}

export interface CampusDatabase {
  rooms: Room[];
  schedules: ClassSchedule[];
}

export interface UserBooking {
  id: string;
  roomId: number;
  date: string;
  startTime: string;
  endTime: string;
  attendees: number;
  purpose: string;
  createdAt: string;
}

export type SortOption = 'name-asc' | 'name-desc' | 'capacity-asc' | 'capacity-desc';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error';
  message: string;
  description?: string;
}

export interface BookingValidationErrors {
  date?: string;
  startTime?: string;
  endTime?: string;
  time?: string;
  attendees?: string;
  purpose?: string;
}

export interface BookingValidationInput {
  date: string;
  startTime: string;
  endTime: string;
  attendees: number | string;
  purpose: string;
}

export interface BookingValidationResult {
  valid: boolean;
  errors: BookingValidationErrors;
  firstError: string | null;
}
