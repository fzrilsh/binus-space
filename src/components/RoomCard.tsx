import { Link } from 'react-router';
import type { ClassSchedule, Room, RoomType, UserBooking } from '../types';
import { getRoomTodayAvailability } from '../utils/bookingValidation';
import { formatFacilityLabel, formatRoomType } from '../utils/dateTime';
import { BuildingIcon, ChevronRightIcon, ClockIcon, UsersIcon } from './Icons';

interface RoomCardProps {
  room: Room;
  schedules: ClassSchedule[];
  userBookings: UserBooking[];
  now: Date;
}

const ROOM_TYPE_DOT: Record<RoomType, string> = {
  classroom: 'bg-primary',
  lab: 'bg-accent',
  meeting: 'bg-success',
  auditorium: 'bg-primary-dark',
};

export function RoomCard({ room, schedules, userBookings, now }: RoomCardProps) {
  const { pillText, tone, todaySummary } = getRoomTodayAvailability(
    room,
    schedules,
    userBookings,
    now
  );

  const dotClass =
    tone === 'open'
      ? 'bg-success'
      : tone === 'booked'
        ? 'bg-primary'
        : tone === 'busy'
          ? 'bg-accent'
          : 'bg-text-secondary';

  return (
    <Link
      to={`/rooms/${room.id}`}
      className="flex flex-col overflow-hidden rounded-[12px] border border-border bg-surface text-text-primary no-underline shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors hover:border-primary active:bg-subtle"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-subtle px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-0.5 text-[12px] font-medium text-text-primary">
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${ROOM_TYPE_DOT[room.type]}`}
            />
            <span>{formatRoomType(room.type)}</span>
          </span>
          <span className="tabular-nums text-[12px] font-medium text-text-secondary">
            {room.code}
          </span>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-0.5 text-[12px] font-medium text-text-primary">
          <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
          <span>{pillText}</span>
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <h2 className="text-[17px] font-semibold leading-[1.35] text-text-primary">
            {room.name}
          </h2>

          <div className="mt-2.5 space-y-1.5 text-[13px] text-text-secondary">
            <div className="flex items-center gap-2">
              <BuildingIcon size={14} className="shrink-0 text-primary" />
              <span>
                {room.building} · Floor {room.floor}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <UsersIcon size={14} className="shrink-0 text-primary" />
                <span className="font-medium text-text-primary">{room.capacity} seats</span>
              </span>
              <span className="tabular-nums inline-flex items-center gap-1.5 text-[13px] text-text-secondary">
                <ClockIcon size={14} className="shrink-0 text-primary" />
                <span>
                  {room.openTime}–{room.closeTime}
                </span>
              </span>
            </div>
          </div>

          <p className="mt-3 rounded-[8px] border border-border/70 bg-subtle px-3 py-2 text-[12px] font-medium text-text-primary">
            {todaySummary}
          </p>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {room.facilities.map((facility) => (
              <span
                key={facility}
                className="rounded-full border border-border bg-subtle px-2.5 py-0.5 text-[12px] font-medium text-text-secondary"
              >
                {formatFacilityLabel(facility)}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3 text-[13px] font-semibold text-primary-dark">
          <span>View schedule &amp; book</span>
          <ChevronRightIcon size={15} className="text-primary" />
        </div>
      </div>
    </Link>
  );
}
