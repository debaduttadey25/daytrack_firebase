import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { classNames, formatTime12, minutesToTime, timeToMinutes } from '../../lib/dateUtils';
import { INPUT, INPUT_ERROR } from '../../lib/ui';
import usePopoverPosition from './usePopoverPosition';

const PANEL_WIDTH = 244;
const HOURS = Array.from({ length: 12 }, (_, index) => index + 1);
const BASE_MINUTES = Array.from({ length: 12 }, (_, index) => index * 5);
const PERIOD_OPTIONS = ['AM', 'PM'].map((period) => ({ value: period }));

function ClockIcon({ className = 'h-4 w-4' }) {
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
      <circle cx="10" cy="10" r="7.25" />
      <path d="M10 5.75V10l2.75 1.75" />
    </svg>
  );
}

function ChevronIcon({ className = 'h-4 w-4' }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="m5 7.5 5 5 5-5" />
    </svg>
  );
}

function TimeColumn({ label, options, selectedValue, onSelect, renderLabel, columnRef }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span
        className="text-center font-label text-[10px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant/70"
        aria-hidden="true"
      >
        {label}
      </span>
      <div
        ref={columnRef}
        role="group"
        aria-label={label}
        className="flex h-[188px] flex-col gap-0.5 overflow-y-auto overscroll-contain rounded-xl border border-outline-variant/60 bg-surface-container-lowest/50 p-1"
      >
        {options.map((option) => {
          const selected = String(option.value) === String(selectedValue);
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              data-selected={selected ? 'true' : undefined}
              onClick={() => onSelect(option.value)}
              className={classNames(
                'shrink-0 rounded-lg px-2 py-1.5 text-center font-mono text-[13px] tabular-nums transition-colors duration-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary',
                selected
                  ? 'bg-primary-container font-semibold text-on-primary-container shadow-[0_6px_14px_-8px_color-mix(in_srgb,var(--dt-primary-container)_85%,transparent)]'
                  : 'text-on-surface-variant hover:bg-surface-container-highest hover:text-on-surface',
              )}
            >
              {renderLabel(option.value)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Custom scrollable time picker (hour, minute, AM/PM) styled to match the
 * DayTrack select triggers and portaled into the enclosing <dialog>.
 */
export default function TimePicker({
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

  const hasValue = typeof value === 'string' && value.trim() !== '';
  const totalMinutes = timeToMinutes(value);
  const normalizedMinutes =
    Number.isFinite(totalMinutes) ? ((totalMinutes % 1440) + 1440) % 1440 : 17 * 60;
  const hour24 = Math.floor(normalizedMinutes / 60);
  const minute = normalizedMinutes % 60;
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 || 12;

  const [open, setOpen] = useState(false);
  const [portalNode, setPortalNode] = useState(null);

  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const columnRefs = useRef({ hour: null, minute: null, period: null });

  const { panelStyle, placement } = usePopoverPosition({
    open,
    portalNode,
    triggerRef,
    panelRef,
    width: PANEL_WIDTH,
  });

  const minuteOptions = useMemo(() => {
    const set = new Set(BASE_MINUTES);
    set.add(minute);
    return [...set].sort((a, b) => a - b);
  }, [minute]);

  const hourOptions = useMemo(
    () => HOURS.map((hour) => ({ value: hour })),
    [],
  );

  const closePanel = useCallback((refocus = false) => {
    setOpen(false);
    setPortalNode(null);
    if (refocus) triggerRef.current?.focus();
  }, []);

  const openPanel = useCallback(() => {
    const dialog = triggerRef.current?.closest('dialog[open]');
    setPortalNode(dialog || document.body);
    setOpen(true);
  }, []);

  const updateTime = useCallback(
    (nextHour12, nextMinute, nextPeriod) => {
      let hours = nextHour12 % 12;
      if (nextPeriod === 'PM') hours += 12;
      onChange?.(minutesToTime(hours * 60 + nextMinute));
    },
    [onChange],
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

  // Escape closes only the time picker, never the enclosing modal.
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

  // Center the selected values inside each column when the panel opens.
  useEffect(() => {
    if (!open || !portalNode) return undefined;
    const frame = requestAnimationFrame(() => {
      Object.values(columnRefs.current).forEach((column) => {
        if (!column) return;
        const selected = column.querySelector('[data-selected="true"]');
        if (selected) {
          column.scrollTop =
            selected.offsetTop - column.clientHeight / 2 + selected.offsetHeight / 2;
        }
      });
      const node = panelRef.current?.querySelector('[data-selected="true"]');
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

  const panel = open ? (
    <div
      ref={panelRef}
      id={panelId}
      role="dialog"
      aria-label="Choose a time"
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
      <div className="flex items-center justify-between gap-2 px-1 pb-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary"
            aria-hidden="true"
          >
            <ClockIcon className="h-[15px] w-[15px]" />
          </span>
          <span className="truncate font-title text-title-md font-semibold text-on-surface">
            Select time
          </span>
        </div>
        <span className="shrink-0 rounded-md border border-outline-variant/70 bg-surface-container-lowest/60 px-2 py-0.5 font-mono text-[11px] tabular-nums text-primary">
          {formatTime12(normalizedMinutes)}
        </span>
      </div>

      <div className="grid grid-cols-[1fr_1fr_0.85fr] gap-1.5">
        <TimeColumn
          label="Hour"
          options={hourOptions}
          selectedValue={hour12}
          columnRef={(node) => {
            columnRefs.current.hour = node;
          }}
          onSelect={(nextHour) => updateTime(Number(nextHour), minute, period)}
          renderLabel={(hour) => String(hour).padStart(2, '0')}
        />
        <TimeColumn
          label="Min"
          options={minuteOptions}
          selectedValue={minute}
          columnRef={(node) => {
            columnRefs.current.minute = node;
          }}
          onSelect={(nextMinute) => updateTime(hour12, Number(nextMinute), period)}
          renderLabel={(mins) => String(mins).padStart(2, '0')}
        />
        <TimeColumn
          label="Period"
          options={PERIOD_OPTIONS}
          selectedValue={period}
          columnRef={(node) => {
            columnRefs.current.period = node;
          }}
          onSelect={(nextPeriod) => updateTime(hour12, minute, nextPeriod)}
          renderLabel={(label) => label}
        />
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-outline-variant/70 pt-2.5">
        <span className="pl-1 font-mono text-[11px] tabular-nums text-on-surface-variant">
          24h · {minutesToTime(normalizedMinutes)}
        </span>
        <button
          type="button"
          onClick={() => closePanel(true)}
          className="rounded-lg bg-primary/15 px-3 py-1.5 font-label text-label-md font-semibold text-primary transition-colors duration-150 hover:bg-primary/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          Done
        </button>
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
          <ClockIcon
            className={classNames(
              'h-4 w-4 shrink-0 transition-colors duration-150',
              open ? 'text-primary' : 'text-on-surface-variant',
            )}
          />
          <span
            className={classNames(
              'truncate whitespace-nowrap tabular-nums',
              !hasValue && 'text-on-surface-variant/70',
            )}
          >
            {hasValue ? formatTime12(normalizedMinutes) : 'Pick a time'}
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
