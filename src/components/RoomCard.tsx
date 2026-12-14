import { Link } from 'react-router';
import type { ClassSchedule, Room, RoomType, UserBooking } from '../types';
import {
  formatFacilityLabel,
  formatLocalDate,
  formatRoomType,
  isSunday,
  minutesToTime,
  timeToMinutes,
} from '../utils/dateTime';
import { BuildingIcon, ChevronRightIcon, ClockIcon, UsersIcon } from './Icons';

interface RoomCardProps {
  room: Room;
  schedules: ClassSchedule[];
  userBookings: UserBooking[];
  now: Date;
}

const ROOM_TYPE_DOT: Record<RoomType, string> = {
  classroom: 'bg-brand-accent',
  lab: 'bg-badge-orange',
  meeting: 'bg-badge-emerald',
  auditorium: 'bg-badge-violet',
};

function getTodayStatusSummary(
  room: Room,
  schedules: ClassSchedule[],
  userBookings: UserBooking[],
  now: Date
): {
  pillText: string;
  pillTone: 'open' | 'busy' | 'booked' | 'closed';
  todaySummary: string;
} {
  const todayStr = formatLocalDate(now);
  if (isSunday(todayStr)) {
    return {
      pillText: 'Closed today',
      pillTone: 'closed',
      todaySummary: 'Closed on Sundays · Open Mon–Sat',
    };
  }

  const dayOfWeek = now.getDay();
  const openMinutes = timeToMinutes(room.openTime);
  const closeMinutes = timeToMinutes(room.closeTime);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const todayClasses = schedules.filter(
    (s) => s.roomId === room.id && s.dayOfWeek === dayOfWeek
  );
  const todayBookings = userBookings.filter(
    (b) => b.roomId === room.id && b.date === todayStr
  );

  const occupied = [
    ...todayClasses.map((s) => ({
      start: timeToMinutes(s.start),
      end: timeToMinutes(s.end),
      kind: 'class' as const,
    })),
    ...todayBookings.map((b) => ({
      start: timeToMinutes(b.startTime),
      end: timeToMinutes(b.endTime),
      kind: 'booking' as const,
    })),
  ].sort((a, b) => a.start - b.start);

  const occupiedMinutes = occupied.reduce(
    (acc, seg) =>
      acc + Math.max(0, Math.min(closeMinutes, seg.end) - Math.max(openMinutes, seg.start)),
    0
  );
  const freeHours = Math.max(
    0,
    Math.round(((closeMinutes - openMinutes - occupiedMinutes) / 60) * 10) / 10
  );
  const classCountText =
    todayClasses.length === 0
      ? 'No classes today'
      : todayClasses.length === 1
        ? '1 class today'
        : `${todayClasses.length} classes today`;
  const todaySummary = `${classCountText} · ${freeHours}h open`;

  if (currentMinutes < openMinutes) {
    return {
      pillText: `Opens ${room.openTime}`,
      pillTone: 'closed',
      todaySummary,
    };
  }

  if (currentMinutes >= closeMinutes) {
    return {
      pillText: 'Closed for today',
      pillTone: 'closed',
      todaySummary: 'Reopens tomorrow',
    };
  }

  const active = occupied.find(
    (seg) => currentMinutes >= seg.start && currentMinutes < seg.end
  );
  if (active) {
    return {
      pillText:
        active.kind === 'booking'
          ? `Your booking · Until ${minutesToTime(active.end)}`
          : `In class · Free ${minutesToTime(active.end)}`,
      pillTone: active.kind === 'booking' ? 'booked' : 'busy',
      todaySummary,
    };
  }

  const next = occupied.find((seg) => seg.start > currentMinutes);
  return {
    pillText: next ? `Available until ${minutesToTime(next.start)}` : 'Available now',
    pillTone: 'open',
    todaySummary,
  };
}

export function RoomCard({ room, schedules, userBookings, now }: RoomCardProps) {
  const { pillText, pillTone, todaySummary } = getTodayStatusSummary(
    room,
    schedules,
    userBookings,
    now
  );

  const dotClass =
    pillTone === 'open'
      ? 'bg-success'
      : pillTone === 'booked'
        ? 'bg-brand-accent'
        : pillTone === 'busy'
          ? 'bg-warning'
          : 'bg-muted';

  return (
    <Link
      to={`/rooms/${room.id}`}
      className="flex flex-col overflow-hidden rounded-[12px] border border-hairline bg-canvas text-ink no-underline shadow-[0_1px_2px_rgba(0,0,0,0.04)] active:bg-surface-soft"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-surface-card px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-canvas px-2.5 py-0.5 text-[12px] font-medium text-ink">
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${ROOM_TYPE_DOT[room.type]}`}
            />
            <span>{formatRoomType(room.type)}</span>
          </span>
          <span className="tabular-nums text-[12px] font-medium text-muted">
            {room.code}
          </span>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-canvas px-2.5 py-0.5 text-[12px] font-medium text-ink">
          <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
          <span>{pillText}</span>
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <h2 className="text-[17px] font-semibold leading-[1.35] text-ink">
            {room.name}
          </h2>

          <div className="mt-2.5 space-y-1.5 text-[13px] text-body">
            <div className="flex items-center gap-2">
              <BuildingIcon size={14} className="shrink-0 text-muted" />
              <span>
                {room.building} · Floor {room.floor}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <UsersIcon size={14} className="shrink-0 text-muted" />
                <span className="font-medium text-ink">{room.capacity} seats</span>
              </span>
              <span className="tabular-nums inline-flex items-center gap-1.5 text-[13px] text-muted">
                <ClockIcon size={14} className="shrink-0 text-muted" />
                <span>
                  {room.openTime}–{room.closeTime}
                </span>
              </span>
            </div>
          </div>

          <p className="mt-3 rounded-[8px] border border-hairline-soft bg-surface-soft px-3 py-2 text-[12px] font-medium text-body">
            {todaySummary}
          </p>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {room.facilities.map((facility) => (
              <span
                key={facility}
                className="rounded-full bg-surface-card px-2.5 py-0.5 text-[12px] font-medium text-body"
              >
                {formatFacilityLabel(facility)}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-hairline-soft pt-3 text-[13px] font-semibold text-ink">
          <span>View schedule &amp; book</span>
          <ChevronRightIcon size={15} className="text-muted" />
        </div>
      </div>
    </Link>
  );
}
