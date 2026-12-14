import type { Room, SortOption } from '../types';

export interface RoomFilterState {
  search: string;
  building: string;
  minCapacity: string;
  facilities: string[];
  sort: SortOption;
}

export const DEFAULT_ROOM_FILTERS: RoomFilterState = {
  search: '',
  building: '',
  minCapacity: '',
  facilities: [],
  sort: 'name-asc',
};

const VALID_SORTS: ReadonlySet<string> = new Set([
  'name-asc',
  'name-desc',
  'capacity-asc',
  'capacity-desc',
]);

export function normalizeBuildingParam(raw: string, availableBuildings: string[]): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const exact = availableBuildings.find((b) => b.toLowerCase() === trimmed.toLowerCase());
  if (exact) return exact;
  // Support shorthand query param like ?building=A -> Building A
  const prefixed = availableBuildings.find(
    (b) => b.toLowerCase() === `building ${trimmed.toLowerCase()}`
  );
  return prefixed ?? trimmed;
}

export function toBuildingQueryValue(building: string): string {
  if (!building) return '';
  if (building.startsWith('Building ')) {
    return building.slice('Building '.length);
  }
  return building;
}

export function parseFiltersFromSearchParams(
  params: URLSearchParams,
  availableBuildings: string[]
): RoomFilterState {
  const search = params.get('search') ?? '';
  const rawBuilding = params.get('building') ?? '';
  const building = normalizeBuildingParam(rawBuilding, availableBuildings);
  const rawMinCap = params.get('minCapacity') ?? '';
  const parsedCap = Number(rawMinCap);
  const minCapacity =
    rawMinCap !== '' && !Number.isNaN(parsedCap) && parsedCap > 0 ? String(Math.floor(parsedCap)) : '';
  const rawFacilities = params.get('facilities') ?? '';
  const facilities = rawFacilities
    ? rawFacilities
        .split(',')
        .map((f) => f.trim().toLowerCase())
        .filter(Boolean)
    : [];
  const rawSort = params.get('sort') ?? 'name-asc';
  const sort: SortOption = VALID_SORTS.has(rawSort) ? (rawSort as SortOption) : 'name-asc';

  return {
    search,
    building,
    minCapacity,
    facilities,
    sort,
  };
}

export function serializeFiltersToSearchParams(filters: RoomFilterState): URLSearchParams {
  const params = new URLSearchParams();
  const trimmedSearch = filters.search.trim();
  if (trimmedSearch) {
    params.set('search', trimmedSearch);
  }
  if (filters.building) {
    params.set('building', toBuildingQueryValue(filters.building));
  }
  if (filters.minCapacity && Number(filters.minCapacity) > 0) {
    params.set('minCapacity', filters.minCapacity);
  }
  if (filters.facilities.length > 0) {
    params.set('facilities', filters.facilities.join(','));
  }
  if (filters.sort !== 'name-asc') {
    params.set('sort', filters.sort);
  }
  return params;
}

export function filterAndSortRooms(rooms: Room[], filters: RoomFilterState): Room[] {
  const query = filters.search.trim().toLowerCase();
  const minCap = filters.minCapacity ? Number(filters.minCapacity) : 0;

  const filtered = rooms.filter((room) => {
    if (query) {
      const matchesSearch =
        room.name.toLowerCase().includes(query) ||
        room.code.toLowerCase().includes(query) ||
        room.building.toLowerCase().includes(query);
      if (!matchesSearch) return false;
    }

    if (filters.building) {
      if (room.building.toLowerCase() !== filters.building.toLowerCase()) {
        return false;
      }
    }

    if (!Number.isNaN(minCap) && minCap > 0) {
      if (room.capacity < minCap) return false;
    }

    if (filters.facilities.length > 0) {
      const roomFacilities = new Set(room.facilities.map((f) => f.toLowerCase()));
      const hasAll = filters.facilities.every((f) => roomFacilities.has(f.toLowerCase()));
      if (!hasAll) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (filters.sort) {
      case 'name-desc':
        return b.name.localeCompare(a.name);
      case 'capacity-desc':
        return b.capacity - a.capacity || a.name.localeCompare(b.name);
      case 'capacity-asc':
        return a.capacity - b.capacity || a.name.localeCompare(b.name);
      case 'name-asc':
      default:
        return a.name.localeCompare(b.name);
    }
  });
}

export function hasActiveFilters(filters: RoomFilterState): boolean {
  return Boolean(
    filters.search.trim() ||
      filters.building ||
      (filters.minCapacity && Number(filters.minCapacity) > 0) ||
      filters.facilities.length > 0 ||
      filters.sort !== 'name-asc'
  );
}
