import type { RoomType, UserBooking } from '../types';

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const LONG_DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;
const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDate(dateStr: string): Date {
  const parts = dateStr.split('-').map(Number);
  const year = parts[0] ?? 1970;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  return new Date(year, month - 1, day, 0, 0, 0, 0);
}

export function isValidDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const parsed = parseLocalDate(dateStr);
  return !Number.isNaN(parsed.getTime()) && formatLocalDate(parsed) === dateStr;
}

export function addDays(dateStr: string, days: number): string {
  const date = parseLocalDate(dateStr);
  date.setDate(date.getDate() + days);
  return formatLocalDate(date);
}

export function diffDays(fromDateStr: string, toDateStr: string): number {
  const from = parseLocalDate(fromDateStr);
  const to = parseLocalDate(toDateStr);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((to.getTime() - from.getTime()) / msPerDay);
}

export function getDayOfWeek(dateStr: string): number {
  return parseLocalDate(dateStr).getDay();
}

export function isSunday(dateStr: string): boolean {
  return getDayOfWeek(dateStr) === 0;
}

export function timeToMinutes(hhmm: string): number {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm);
  if (!match) return Number.NaN;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return Number.NaN;
  }
  return hours * 60 + minutes;
}

export function minutesToTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function generateTimeSlots(openTime: string, closeTime: string, step = 30): string[] {
  const start = timeToMinutes(openTime);
  const end = timeToMinutes(closeTime);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) {
    return [];
  }
  const slots: string[] = [];
  for (let m = start; m <= end; m += step) {
    slots.push(minutesToTime(m));
  }
  return slots;
}

export function formatDisplayDate(dateStr: string): string {
  const date = parseLocalDate(dateStr);
  const dayName = LONG_DAYS[date.getDay()] ?? '';
  const monthName = SHORT_MONTHS[date.getMonth()] ?? '';
  return `${dayName}, ${date.getDate()} ${monthName} ${date.getFullYear()}`;
}

export function formatShortDate(dateStr: string): string {
  const date = parseLocalDate(dateStr);
  const dayName = SHORT_DAYS[date.getDay()] ?? '';
  const monthName = SHORT_MONTHS[date.getMonth()] ?? '';
  return `${dayName}, ${date.getDate()} ${monthName}`;
}

export function formatToastDate(dateStr: string): string {
  const date = parseLocalDate(dateStr);
  const dayName = SHORT_DAYS[date.getDay()] ?? '';
  const monthName = SHORT_MONTHS[date.getMonth()] ?? '';
  return `${dayName} ${date.getDate()} ${monthName}`;
}

export function getBookingStartTimestamp(booking: UserBooking): number {
  const date = parseLocalDate(booking.date);
  const mins = timeToMinutes(booking.startTime);
  date.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
  return date.getTime();
}

export function isBookingPast(booking: UserBooking, now: Date = new Date()): boolean {
  return getBookingStartTimestamp(booking) <= now.getTime();
}

const FACILITY_LABELS: Record<string, string> = {
  pcs: 'PCs',
  ac: 'AC',
  'sound-system': 'Sound system',
  projector: 'Projector',
  whiteboard: 'Whiteboard',
};

export function formatFacilityLabel(facility: string): string {
  const known = FACILITY_LABELS[facility.toLowerCase()];
  if (known) return known;
  return facility
    .split('-')
    .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : ''))
    .join(' ');
}

const ROOM_TYPE_LABELS: Record<RoomType, string> = {
  classroom: 'Classroom',
  lab: 'Lab',
  meeting: 'Meeting',
  auditorium: 'Auditorium',
};

export function formatRoomType(type: RoomType): string {
  return ROOM_TYPE_LABELS[type];
}

export function getInitialBookingDate(now: Date = new Date()): string {
  return formatLocalDate(now);
}
