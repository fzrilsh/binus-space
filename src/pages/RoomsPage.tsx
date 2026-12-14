import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useCampusData } from '../api/campusData';
import { CloseIcon, SearchIcon } from '../components/Icons';
import { RoomCard } from '../components/RoomCard';
import { useBookings } from '../context/bookingsContext';
import type { SortOption } from '../types';
import { formatFacilityLabel } from '../utils/dateTime';
import {
  DEFAULT_ROOM_FILTERS,
  filterAndSortRooms,
  hasActiveFilters,
  parseFiltersFromSearchParams,
  serializeFiltersToSearchParams,
} from '../utils/roomFilters';

export function RoomsPage() {
  const { data, isLoading, isError, error, refetch } = useCampusData();
  const { bookings, now } = useBookings();
  const [searchParams, setSearchParams] = useSearchParams();

  const availableBuildings = useMemo(() => {
    if (!data) return [];
    return Array.from(new Set(data.rooms.map((r) => r.building))).sort((a, b) =>
      a.localeCompare(b)
    );
  }, [data]);

  const availableFacilities = useMemo(() => {
    if (!data) return [];
    const set = new Set<string>();
    for (const room of data.rooms) {
      for (const f of room.facilities) {
        set.add(f);
      }
    }
    return Array.from(set);
  }, [data]);

  const filters = useMemo(
    () => parseFiltersFromSearchParams(searchParams, availableBuildings),
    [searchParams, availableBuildings]
  );

  const [searchInput, setSearchInput] = useState(filters.search);
  const [prevUrlSearch, setPrevUrlSearch] = useState(filters.search);

  if (filters.search !== prevUrlSearch) {
    setPrevUrlSearch(filters.search);
    setSearchInput(filters.search);
  }

  useEffect(() => {
    if (searchInput === filters.search) return;
    const timer = window.setTimeout(() => {
      const next = serializeFiltersToSearchParams({
        ...filters,
        search: searchInput,
      });
      setSearchParams(next, { replace: true });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, filters, setSearchParams]);

  const updateFilters = (patch: Partial<typeof filters>) => {
    const nextFilters = { ...filters, ...patch };
    setSearchParams(serializeFiltersToSearchParams(nextFilters), { replace: true });
  };

  const toggleFacility = (facility: string) => {
    const normalized = facility.toLowerCase();
    const exists = filters.facilities.includes(normalized);
    const nextFacilities = exists
      ? filters.facilities.filter((item) => item !== normalized)
      : [...filters.facilities, normalized];
    updateFilters({ facilities: nextFacilities });
  };

  const clearAllFilters = () => {
    setSearchInput('');
    setSearchParams(serializeFiltersToSearchParams(DEFAULT_ROOM_FILTERS), { replace: true });
  };

  const filteredRooms = useMemo(() => {
    if (!data) return [];
    return filterAndSortRooms(data.rooms, filters);
  }, [data, filters]);

  const roomCountLabel =
    filteredRooms.length === 1 ? '1 room found' : `${filteredRooms.length} rooms`;

  return (
    <div>
      <header className="mb-5">
        <h1 className="font-display text-[26px] leading-[1.2] text-text-primary sm:text-[32px]">
          Rooms
        </h1>
        <p className="mt-1 text-[14px] text-text-secondary">
          Pick a campus room to view today&apos;s open times and reserve a slot for study or group meetings.
        </p>
      </header>

      <section
        aria-label="Room search and filters"
        className="mb-6 rounded-[12px] border border-border bg-surface p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
      >
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-[minmax(0,1fr)_165px_145px_205px] lg:gap-3">
          <div className="col-span-2 lg:col-span-1">
            <label htmlFor="room-search" className="visually-hidden">
              Search room or building
            </label>
            <div className="relative">
              <SearchIcon
                size={15}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-secondary"
              />
              <input
                id="room-search"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search room or building..."
                className="h-11 w-full rounded-[8px] border border-border bg-subtle pr-9 pl-9 text-[14px] text-text-primary placeholder:text-text-secondary focus:bg-surface lg:h-10"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    updateFilters({ search: '' });
                  }}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[6px] text-text-secondary hover:bg-surface active:bg-subtle"
                >
                  <CloseIcon size={13} />
                </button>
              )}
            </div>
          </div>

          <div className="col-span-1">
            <label htmlFor="filter-building" className="visually-hidden">
              Building
            </label>
            <select
              id="filter-building"
              value={filters.building}
              onChange={(e) => updateFilters({ building: e.target.value })}
              className="h-11 w-full rounded-[8px] border border-border bg-surface px-3 text-[14px] text-text-primary lg:h-10"
            >
              <option value="">All buildings</option>
              {availableBuildings.map((building) => (
                <option key={building} value={building}>
                  {building}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-1">
            <label htmlFor="filter-min-capacity" className="visually-hidden">
              Minimum capacity
            </label>
            <input
              id="filter-min-capacity"
              type="number"
              min={1}
              inputMode="numeric"
              value={filters.minCapacity}
              onChange={(e) => {
                const raw = e.target.value;
                if (raw === '') {
                  updateFilters({ minCapacity: '' });
                  return;
                }
                const num = Number(raw);
                if (!Number.isNaN(num) && num >= 0) {
                  updateFilters({ minCapacity: String(Math.floor(num)) });
                }
              }}
              placeholder="Min. capacity"
              className="h-11 w-full rounded-[8px] border border-border bg-surface px-3 text-[14px] text-text-primary placeholder:text-text-secondary lg:h-10"
            />
          </div>

          <div className="col-span-2 lg:col-span-1">
            <label htmlFor="sort-rooms" className="visually-hidden">
              Sort rooms
            </label>
            <select
              id="sort-rooms"
              value={filters.sort}
              onChange={(e) => updateFilters({ sort: e.target.value as SortOption })}
              className="h-11 w-full rounded-[8px] border border-border bg-surface px-3 text-[14px] text-text-primary lg:h-10"
            >
              <option value="name-asc">Sort: Name (A–Z)</option>
              <option value="name-desc">Sort: Name (Z–A)</option>
              <option value="capacity-desc">Sort: Capacity (high–low)</option>
              <option value="capacity-asc">Sort: Capacity (low–high)</option>
            </select>
          </div>
        </div>

        <div className="mt-3.5 flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-medium text-text-secondary">Facilities:</span>
            {availableFacilities.map((facility) => {
              const selected = filters.facilities.includes(facility.toLowerCase());
              return (
                <button
                  key={facility}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleFacility(facility)}
                  className={`min-h-[36px] rounded-full border px-3 py-1 text-[13px] font-semibold transition-colors sm:min-h-[32px] ${
                    selected
                      ? 'border-primary-dark bg-primary-dark text-text-inverse'
                      : 'border-border bg-subtle text-text-primary hover:border-primary'
                  }`}
                >
                  {formatFacilityLabel(facility)}
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
            {hasActiveFilters(filters) && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="rounded-[6px] px-2 py-1 text-[13px] font-semibold text-primary-dark underline underline-offset-2 hover:bg-subtle"
              >
                Clear filters
              </button>
            )}
            <div
              aria-live="polite"
              className="tabular-nums text-[13px] font-medium text-text-secondary"
            >
              {isLoading ? 'Loading rooms...' : roomCountLabel}
            </div>
          </div>
        </div>
      </section>

      {isLoading && (
        <div
          aria-label="Loading rooms"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5"
        >
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="h-[248px] animate-pulse rounded-[12px] border border-border bg-surface"
            />
          ))}
        </div>
      )}

      {isError && (
        <div
          role="alert"
          className="flex flex-col items-center justify-center rounded-[12px] border border-border bg-surface px-6 py-14 text-center"
        >
          <h2 className="text-[18px] font-semibold text-text-primary">Unable to load rooms</h2>
          <p className="mt-1 text-[14px] text-text-secondary">
            {error instanceof Error ? error.message : 'Something went wrong while fetching room data.'}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-4 h-10 rounded-[8px] bg-primary px-5 text-[14px] font-semibold text-text-inverse hover:bg-primary-dark"
          >
            Retry
          </button>
        </div>
      )}

      {!isLoading && !isError && filteredRooms.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-[12px] border border-border bg-surface px-6 py-14 text-center">
          <h2 className="text-[18px] font-semibold text-text-primary">No rooms match your search.</h2>
          <p className="mt-1 text-[14px] text-text-secondary">
            Try adjusting your search query, building, capacity, or facility filters.
          </p>
          <button
            type="button"
            onClick={clearAllFilters}
            className="mt-4 h-10 rounded-[8px] border border-border bg-surface px-4 text-[14px] font-semibold text-primary-dark hover:bg-subtle"
          >
            Clear filters
          </button>
        </div>
      )}

      {!isLoading && !isError && filteredRooms.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {filteredRooms.map((room) => (
            <RoomCard
              key={room.id}
              room={room}
              schedules={data?.schedules ?? []}
              userBookings={bookings}
              now={now}
            />
          ))}
        </div>
      )}
    </div>
  );
}
