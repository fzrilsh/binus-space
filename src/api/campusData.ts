import { useQuery } from '@tanstack/react-query';
import type { CampusDatabase, ClassSchedule, Room, RoomType } from '../types';

const VALID_ROOM_TYPES: ReadonlySet<string> = new Set([
  'classroom',
  'lab',
  'meeting',
  'auditorium',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isRoom(value: unknown): value is Room {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'number' &&
    typeof value.code === 'string' &&
    typeof value.name === 'string' &&
    typeof value.building === 'string' &&
    typeof value.floor === 'number' &&
    typeof value.type === 'string' &&
    VALID_ROOM_TYPES.has(value.type as RoomType) &&
    typeof value.capacity === 'number' &&
    Array.isArray(value.facilities) &&
    value.facilities.every((item) => typeof item === 'string') &&
    typeof value.openTime === 'string' &&
    typeof value.closeTime === 'string'
  );
}

function isClassSchedule(value: unknown): value is ClassSchedule {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.roomId === 'number' &&
    typeof value.dayOfWeek === 'number' &&
    typeof value.start === 'string' &&
    typeof value.end === 'string' &&
    typeof value.title === 'string'
  );
}

function isCampusDatabase(value: unknown): value is CampusDatabase {
  if (!isRecord(value)) return false;
  return (
    Array.isArray(value.rooms) &&
    value.rooms.every(isRoom) &&
    Array.isArray(value.schedules) &&
    value.schedules.every(isClassSchedule)
  );
}

export async function fetchCampusData(): Promise<CampusDatabase> {
  const response = await fetch('/data/db.json');
  if (!response.ok) {
    throw new Error(`Failed to load campus data (${response.status})`);
  }
  const data: unknown = await response.json();
  if (!isCampusDatabase(data)) {
    throw new Error('Campus data format is invalid.');
  }
  return data;
}

export function useCampusData() {
  return useQuery({
    queryKey: ['campus-data'],
    queryFn: fetchCampusData,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}
