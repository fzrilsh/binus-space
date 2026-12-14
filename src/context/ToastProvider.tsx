import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ToastMessage } from '../types';
import { ToastContext, type ToastContextValue } from './toastContext';

const DEFAULT_DISMISS_MS = 5000;
const EXIT_ANIMATION_MS = 180;

interface ToastItemState extends ToastMessage {
  closing: boolean;
  durationMs: number;
}

interface ToastTimerEntry {
  remaining: number;
  startedAt: number | null;
  timeoutId: number | null;
}

function generateToastId(): string {
  return `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItemState[]>([]);
  const [announcement, setAnnouncement] = useState('');
  const timersRef = useRef<Map<string, ToastTimerEntry>>(new Map());
  const exitTimersRef = useRef<Map<string, number>>(new Map());
  const regionRef = useRef<HTMLDivElement | null>(null);

  const clearEntry = useCallback((id: string) => {
    const entry = timersRef.current.get(id);
    if (entry?.timeoutId !== null && entry?.timeoutId !== undefined) {
      window.clearTimeout(entry.timeoutId);
    }
    timersRef.current.delete(id);
  }, []);

  const dismissToast = useCallback(
    (id: string) => {
      if (exitTimersRef.current.has(id)) return;
      clearEntry(id);
      setToasts((prev) =>
        prev.map((item) => (item.id === id ? { ...item, closing: true } : item))
      );

      const exitId = window.setTimeout(() => {
        exitTimersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, EXIT_ANIMATION_MS);
      exitTimersRef.current.set(id, exitId);
    },
    [clearEntry]
  );

  const startTimer = useCallback(
    (id: string, duration: number) => {
      const existing = timersRef.current.get(id);
      if (existing?.timeoutId !== null && existing?.timeoutId !== undefined) {
        window.clearTimeout(existing.timeoutId);
      }
      const timeoutId = window.setTimeout(() => {
        dismissToast(id);
      }, duration);
      timersRef.current.set(id, {
        remaining: duration,
        startedAt: Date.now(),
        timeoutId,
      });
    },
    [dismissToast]
  );

  const pauseTimers = useCallback(() => {
    const now = Date.now();
    for (const [id, entry] of timersRef.current.entries()) {
      if (entry.timeoutId !== null) {
        window.clearTimeout(entry.timeoutId);
        const elapsed = entry.startedAt !== null ? now - entry.startedAt : 0;
        timersRef.current.set(id, {
          remaining: Math.max(250, entry.remaining - elapsed),
          startedAt: null,
          timeoutId: null,
        });
      }
    }
  }, []);

  const resumeTimers = useCallback(() => {
    for (const [id, entry] of timersRef.current.entries()) {
      if (entry.timeoutId === null) {
        startTimer(id, entry.remaining);
      }
    }
  }, [startTimer]);

  const showToast = useCallback(
    (
      message: string,
      type: ToastMessage['type'] = 'success',
      durationMs = DEFAULT_DISMISS_MS,
      description?: string
    ) => {
      const id = generateToastId();
      setToasts((prev) => [
        ...prev,
        { id, type, message, description, closing: false, durationMs },
      ]);
      const spoken = description ? `${message}. ${description}` : message;
      setAnnouncement(spoken);
      startTimer(id, durationMs);

      const docWithNotify = document as Document & {
        ariaNotify?: (text: string) => void;
      };
      if (typeof docWithNotify.ariaNotify === 'function') {
        docWithNotify.ariaNotify(spoken);
      }
    },
    [startTimer]
  );

  useEffect(() => {
    const timers = timersRef.current;
    const exitTimers = exitTimersRef.current;
    return () => {
      for (const entry of timers.values()) {
        if (entry.timeoutId !== null) {
          window.clearTimeout(entry.timeoutId);
        }
      }
      timers.clear();
      for (const exitId of exitTimers.values()) {
        window.clearTimeout(exitId);
      }
      exitTimers.clear();
    };
  }, []);

  useEffect(() => {
    const el = regionRef.current;
    if (!el || !('popover' in HTMLElement.prototype)) return;
    try {
      if (toasts.length > 0) {
        if (!el.matches(':popover-open')) {
          el.showPopover();
        }
      } else if (el.matches(':popover-open')) {
        el.hidePopover();
      }
    } catch {
      // Fallback safely to fixed positioning if popover API rejects
    }
  }, [toasts.length]);

  const value = useMemo<ToastContextValue>(
    () => ({ toasts, showToast, dismissToast }),
    [toasts, showToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <p className="visually-hidden">Screen reader notifications</p>
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
      <div
        ref={regionRef}
        role="region"
        aria-label="Notifications"
        popover="manual"
        onMouseEnter={pauseTimers}
        onMouseLeave={resumeTimers}
        onFocus={pauseTimers}
        onBlur={resumeTimers}
        className="toast-region pointer-events-none fixed inset-auto top-3 right-3 left-3 z-50 m-0 flex w-[calc(100vw-24px)] flex-col items-end gap-2.5 overflow-visible border-0 bg-transparent p-0 sm:top-5 sm:right-5 sm:left-auto sm:w-auto"
      >
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismissToast} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastItem({
  toast,
  onDismiss,
}: {
  toast: ToastItemState;
  onDismiss: (id: string) => void;
}) {
  const isError = toast.type === 'error';

  return (
    <div
      className={`pointer-events-auto relative w-full overflow-hidden rounded-[12px] border bg-surface shadow-[0_10px_28px_rgba(0,82,122,0.12),0_2px_6px_rgba(0,0,0,0.04)] sm:w-auto sm:min-w-[330px] sm:max-w-[440px] ${
        toast.closing ? 'toast-exit' : 'toast-enter'
      } ${isError ? 'border-danger/60' : 'border-border'}`}
    >
      <div className="flex items-start gap-3 px-4 py-3.5">
        <span
          aria-hidden="true"
          className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${
            isError
              ? 'border-danger/25 bg-subtle text-danger'
              : 'border-border bg-subtle text-success'
          }`}
        >
          {isError ? (
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
              <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.5" />
              <path d="M8 4.8v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <circle cx="8" cy="11.2" r="0.85" fill="currentColor" />
            </svg>
          ) : (
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
              <path
                d="M3.5 8.5 6.5 11.5 12.5 4.5"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </span>

        <div className="min-w-0 flex-1 pt-0.5">
          <p className="text-[13px] font-semibold leading-[1.35] text-text-primary">
            {toast.message}
          </p>
          {toast.description && (
            <p className="tabular-nums mt-0.5 text-[12px] leading-[1.4] text-text-secondary">
              {toast.description}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          aria-label="Dismiss notification"
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-text-secondary hover:bg-subtle active:bg-border/40"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <path
              d="M3.5 3.5l7 7M10.5 3.5l-7 7"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>

      <div aria-hidden="true" className="h-[2px] w-full bg-subtle">
        <div
          style={{ animationDuration: `${toast.durationMs}ms` }}
          className={`toast-progress-bar h-full w-full ${
            isError ? 'bg-danger' : 'bg-primary'
          }`}
        />
      </div>
    </div>
  );
}
