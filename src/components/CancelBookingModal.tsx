import { useId } from 'react';
import type { Room, UserBooking } from '../types';
import { formatShortDate, parseLocalDate } from '../utils/dateTime';
import { ModalDialog } from './ModalDialog';

interface CancelBookingModalProps {
  open: boolean;
  booking: UserBooking | null;
  room: Room | undefined;
  onClose: () => void;
  onConfirm: (booking: UserBooking) => void;
}

export function CancelBookingModal({
  open,
  booking,
  room,
  onClose,
  onConfirm,
}: CancelBookingModalProps) {
  const titleId = useId();

  if (!booking) return null;

  const year = parseLocalDate(booking.date).getFullYear();
  const roomName = room ? room.name : `Room ${booking.roomId}`;
  const peopleLabel = booking.attendees === 1 ? '1 person' : `${booking.attendees} people`;

  return (
    <ModalDialog open={open} onClose={onClose} titleId={titleId} widthClassName="w-full max-w-[440px]">
      <h1 id={titleId} className="font-display text-[20px] leading-[1.25] text-ink">
        Cancel this booking?
      </h1>

      <div className="mt-4 rounded-[10px] border border-hairline bg-surface-card p-3.5 text-[13px]">
        <div className="font-semibold text-ink">
          {roomName} · {formatShortDate(booking.date)} {year} ·{' '}
          <span className="tabular-nums">
            {booking.startTime}–{booking.endTime}
          </span>
        </div>
        <div className="mt-1 text-muted">
          {booking.purpose} · {peopleLabel}
        </div>
      </div>

      <p className="mt-3.5 text-[14px] text-body">This can&apos;t be undone.</p>

      <div className="mt-5 flex items-center justify-end gap-2.5">
        <button
          type="button"
          autoFocus
          onClick={onClose}
          className="h-10 rounded-[8px] border border-hairline bg-canvas px-4 text-[14px] font-semibold text-ink active:bg-surface-card"
        >
          Keep booking
        </button>
        <button
          type="button"
          onClick={() => onConfirm(booking)}
          className="h-10 rounded-[8px] bg-primary px-4 text-[14px] font-semibold text-on-primary active:bg-primary-active"
        >
          Cancel booking
        </button>
      </div>
    </ModalDialog>
  );
}
