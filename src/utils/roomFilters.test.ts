import { describe, expect, it } from 'vitest';
import type { Room } from '../types';
import {
  DEFAULT_ROOM_FILTERS,
  filterAndSortRooms,
  parseFiltersFromSearchParams,
  serializeFiltersToSearchParams,
} from './roomFilters';

const sampleRooms: Room[] = [
  {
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
  },
  {
    id: 501,
    code: 'A-501',
    name: 'Lab A-501',
    building: 'Building A',
    floor: 5,
    type: 'lab',
    capacity: 36,
    facilities: ['pcs', 'projector', 'ac'],
    openTime: '08:00',
    closeTime: '20:00',
  },
  {
    id: 201,
    code: 'B-201',
    name: 'Auditorium B-201',
    building: 'Building B',
    floor: 2,
    type: 'auditorium',
    capacity: 180,
    facilities: ['projector', 'sound-system', 'ac'],
    openTime: '07:00',
    closeTime: '21:00',
  },
  {
    id: 602,
    code: 'C-602',
    name: 'Room C-602',
    building: 'Building C',
    floor: 6,
    type: 'meeting',
    capacity: 8,
    facilities: ['whiteboard', 'ac'],
    openTime: '08:00',
    closeTime: '20:00',
  },
];

describe('roomFilters', () => {
  it('filters by search query across room name and building', () => {
    const byName = filterAndSortRooms(sampleRooms, {
      ...DEFAULT_ROOM_FILTERS,
      search: 'lab',
    });
    expect(byName.map((r) => r.id)).toEqual([501]);

    const byBuilding = filterAndSortRooms(sampleRooms, {
      ...DEFAULT_ROOM_FILTERS,
      search: 'building b',
    });
    expect(byBuilding.map((r) => r.id)).toEqual([201]);
  });

  it('combines building, minCapacity, and multiple facilities with AND logic', () => {
    const result = filterAndSortRooms(sampleRooms, {
      search: '',
      building: 'Building A',
      minCapacity: '30',
      facilities: ['pcs', 'projector'],
      sort: 'name-asc',
    });
    expect(result.map((r) => r.id)).toEqual([501]);
  });

  it('sorts by name and capacity ascending/descending', () => {
    expect(
      filterAndSortRooms(sampleRooms, { ...DEFAULT_ROOM_FILTERS, sort: 'name-asc' }).map(
        (r) => r.id
      )
    ).toEqual([201, 501, 701, 602]);

    expect(
      filterAndSortRooms(sampleRooms, { ...DEFAULT_ROOM_FILTERS, sort: 'name-desc' }).map(
        (r) => r.id
      )
    ).toEqual([602, 701, 501, 201]);

    expect(
      filterAndSortRooms(sampleRooms, { ...DEFAULT_ROOM_FILTERS, sort: 'capacity-desc' }).map(
        (r) => r.id
      )
    ).toEqual([201, 701, 501, 602]);

    expect(
      filterAndSortRooms(sampleRooms, { ...DEFAULT_ROOM_FILTERS, sort: 'capacity-asc' }).map(
        (r) => r.id
      )
    ).toEqual([602, 501, 701, 201]);
  });

  it('serializes and parses URL query parameters cleanly including shorthand building=A', () => {
    const params = new URLSearchParams('building=A&minCapacity=30&facilities=projector,ac');
    const parsed = parseFiltersFromSearchParams(params, ['Building A', 'Building B', 'Building C']);
    expect(parsed).toEqual({
      search: '',
      building: 'Building A',
      minCapacity: '30',
      facilities: ['projector', 'ac'],
      sort: 'name-asc',
    });

    const serialized = serializeFiltersToSearchParams(parsed);
    expect(serialized.toString()).toBe('building=A&minCapacity=30&facilities=projector%2Cac');
  });
});
