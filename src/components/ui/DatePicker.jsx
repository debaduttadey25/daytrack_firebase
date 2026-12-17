import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { classNames, fromDateKey, toDateKey } from '../../lib/dateUtils';
import { INPUT, INPUT_ERROR } from '../../lib/ui';
import usePopoverPosition from './usePopoverPosition';

const PANEL_WIDTH = 296;
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function CalendarIcon({ className = 'h-4 w-4' }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="4.5" width="14" height="12.5" rx="2.5" />
      <path d="M3 8.5h14M6.5 2.75v3M13.5 2.75v3" />
    </svg>
  );
}

function ChevronIcon({ className = 'h-4 w-4', direction = 'down' }) {
  const rotation = direction === 'left' ? 'rotate-90' : direction === 'right' ? '-rotate-90' : '';
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={classNames(className, rotation)}
      aria-hidden="true"
    >
      <path d="m5 7.5 5 5 5-5" />
    </svg>
  );
}

function parseDateKey(value) {
  if (!value) return null;
  const parsed = fromDateKey(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Custom calendar date picker that matches the DayTrack select styling.
 * Renders its panel in the enclosing <dialog> so it never gets clipped by
 * scrollable form bodies.
 */
export default function DatePicker({
  id,
  value,
  onChange,
  invalid = false,
  className = '',
  'aria-describedby': ariaDescribedBy,
}) {
  const generatedId = useId();
  const triggerId = id || `${generatedId}-trigger`;
  const panelId = `${generatedId}-panel`;

  const selectedDate = useMemo(() => parseDateKey(value), [value]);
  const today = new Date();

  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => startOfMonth(selectedDate || new Date()));
  const [portalNode, setPortalNode] = useState(null);

  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const gridRef = useRef(null);

  const { panelStyle, placement } = usePopoverPosition({
    open,
    portalNode,
    triggerRef,
    panelRef,
    width: PANEL_WIDTH,
  });

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(viewMonth));
    return eachDayOfInterval({ start, end: addDays(start, 41) });
  }, [viewMonth]);

  const closePanel = useCallback((refocus = false) => {
    setOpen(false);
    setPortalNode(null);
    if (refocus) triggerRef.current?.focus();
  }, []);

  const openPanel = useCallback(() => {
    setViewMonth(startOfMonth(selectedDate || new Date()));
    const dialog = triggerRef.current?.closest('dialog[open]');
    setPortalNode(dialog || document.body);
    setOpen(true);
  }, [selectedDate]);

  const chooseDay = useCallback(
    (day) => {
      onChange?.(toDateKey(day));
      closePanel(true);
    },
    [closePanel, onChange],
  );

  // Close on outside pointer interaction.
  useEffect(() => {
    if (!open) return undefined;
    const handlePointerDown = (event) => {
      if (panelRef.current?.contains(event.target)) return;
      if (triggerRef.current?.contains(event.target)) return;
      closePanel(false);
    };
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => document.removeEventListener('pointerdown', handlePointerDown, true);
  }, [closePanel, open]);

  // Escape closes only the calendar, never the enclosing modal.
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      closePanel(true);
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [closePanel, open]);

  // Move focus into the calendar grid when it opens.
  useEffect(() => {
    if (!open || !portalNode) return undefined;
    const frame = requestAnimationFrame(() => {
      const node = panelRef.current?.querySelector('[data-day-focused="true"]');
      node?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, portalNode]);

  const handleTriggerKeyDown = (event) => {
    if (event.key === 'ArrowDown' && !open) {
      event.preventDefault();
      openPanel();
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      closePanel(true);
    }
  };

  const handleGridKeyDown = (event) => {
    const grid = gridRef.current;
    if (!grid) return;
    const buttons = Array.from(grid.querySelectorAll('button[data-day-index]'));
    const currentIndex = buttons.indexOf(document.activeElement);
    if (currentIndex < 0) return;

    let nextIndex;
    switch (event.key) {
      case 'ArrowLeft':
        nextIndex = currentIndex - 1;
        break;
      case 'ArrowRight':
        nextIndex = currentIndex + 1;
        break;
      case 'ArrowUp':
        nextIndex = currentIndex - 7;
        break;
      case 'ArrowDown':
        nextIndex = currentIndex + 7;
        break;
      case 'Home':
        nextIndex = currentIndex - (currentIndex % 7);
        break;
      case 'End':
        nextIndex = currentIndex + (6 - (currentIndex % 7));
        break;
      default:
        return;
    }

    if (nextIndex < 0 || nextIndex >= buttons.length) return;
    event.preventDefault();
    buttons[nextIndex].focus({ preventScroll: true });
  };

  const panel = open ? (
    <div
      ref={panelRef}
      id={panelId}
      role="dialog"
      aria-label="Choose a date"
      data-placement={placement}
      className="dt-select-panel overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-high p-3 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)]"
      style={
        panelStyle || {
          position: 'fixed',
          top: 0,
          left: 0,
          width: `${PANEL_WIDTH}px`,
          visibility: 'hidden',
        }
      }
    >
      <div className="flex items-center justify-between gap-2 px-1 pb-3">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary"
            aria-hidden="true"
          >
            <CalendarIcon className="h-[15px] w-[15px]" />
          </span>
          <span className="truncate font-title text-title-md font-semibold text-on-surface">
            {format(viewMonth, 'MMMM yyyy')}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setViewMonth((month) => subMonths(month, 1))}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant transition-colors duration-150 hover:bg-surface-container-highest hover:text-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <ChevronIcon direction="left" />
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setViewMonth((month) => addMonths(month, 1))}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant transition-colors duration-150 hover:bg-surface-container-highest hover:text-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <ChevronIcon direction="right" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 px-0.5 pb-1.5" aria-hidden="true">
        {WEEKDAYS.map((label) => (
          <span
            key={label}
            className="text-center font-label text-[10px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant/70"
          >
            {label}
          </span>
        ))}
      </div>

      <div
        ref={gridRef}
        className="grid grid-cols-7 gap-1"
        role="group"
        aria-label={format(viewMonth, 'MMMM yyyy')}
        onKeyDown={handleGridKeyDown}
      >
        {days.map((day, index) => {
          const isSelected = Boolean(selectedDate && isSameDay(day, selectedDate));
          const isToday = isSameDay(day, today);
          const isCurrentMonth = isSameMonth(day, viewMonth);

          return (
            <button
              key={format(day, 'yyyy-MM-dd')}
              type="button"
              data-day-index={index}
              data-day-focused={
                isSelected || (!selectedDate && isToday) ? 'true' : undefined
              }
              aria-label={format(day, 'EEEE, MMMM d, yyyy')}
              aria-pressed={isSelected}
              onClick={() => chooseDay(day)}
              className={classNames(
                'relative flex h-9 items-center justify-center rounded-[10px] font-body text-[13px] tabular-nums transition-colors duration-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary',
                isSelected
                  ? 'bg-primary-container font-semibold text-on-primary-container shadow-[0_8px_18px_-10px_color-mix(in_srgb,var(--dt-primary-container)_80%,transparent)]'
                  : isToday
                    ? 'bg-primary/10 font-semibold text-primary hover:bg-primary/18'
                    : isCurrentMonth
                      ? 'text-on-surface hover:bg-surface-container-highest'
                      : 'text-on-surface-variant/40 hover:bg-surface-container-highest hover:text-on-surface-variant',
              )}
            >
              {format(day, 'd')}
              {isToday && !isSelected ? (
                <span
                  className="absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-primary"
                  aria-hidden="true"
                />
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-outline-variant/70 pt-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => chooseDay(new Date())}
            className="rounded-lg border border-outline-variant/80 bg-surface-container px-2.5 py-1 font-label text-label-sm font-medium text-on-surface-variant transition-colors duration-150 hover:border-primary/35 hover:bg-primary/10 hover:text-primary"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => chooseDay(addDays(new Date(), 1))}
            className="rounded-lg border border-outline-variant/80 bg-surface-container px-2.5 py-1 font-label text-label-sm font-medium text-on-surface-variant transition-colors duration-150 hover:border-primary/35 hover:bg-primary/10 hover:text-primary"
          >
            Tomorrow
          </button>
        </div>
        {selectedDate ? (
          <span className="truncate pr-1 font-body text-body-sm text-on-surface-variant">
            {format(selectedDate, 'EEE, MMM d')}
          </span>
        ) : null}
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={ariaDescribedBy}
        onClick={() => (open ? closePanel(false) : openPanel())}
        onKeyDown={handleTriggerKeyDown}
        className={classNames(
          INPUT,
          invalid ? INPUT_ERROR : '',
          open ? 'border-primary ring-4 ring-primary/12' : '',
          'relative flex items-center justify-between gap-2 pr-10 text-left',
          className,
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <CalendarIcon
            className={classNames(
              'h-4 w-4 shrink-0 transition-colors duration-150',
              open ? 'text-primary' : 'text-on-surface-variant',
            )}
          />
          <span
            className={classNames(
              'truncate whitespace-nowrap tabular-nums',
              !selectedDate && 'text-on-surface-variant/70',
            )}
          >
            {selectedDate ? format(selectedDate, 'MMM d, yyyy') : 'Pick a date'}
          </span>
        </span>
        <span
          aria-hidden="true"
          className={classNames(
            'pointer-events-none absolute right-3 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded text-on-surface-variant transition-all duration-200',
            open ? 'rotate-180 text-primary' : '',
          )}
        >
          <ChevronIcon />
        </span>
      </button>
      {portalNode ? createPortal(panel, portalNode) : null}
    </>
  );
}
