import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { classNames } from '../../lib/dateUtils';
import { INPUT, INPUT_ERROR } from '../../lib/ui';

const GAP = 6;
const VIEWPORT_PADDING = 8;
const MAX_PANEL_HEIGHT = 288;

function sameValue(a, b) {
  return String(a) === String(b);
}

/**
 * Normalises a flat list of options and/or grouped options
 * (`{ label: 'Group', options: [...] }`) into render rows + a flat list of
 * selectable options for keyboard navigation.
 */
function buildModel(options = []) {
  const rows = [];
  const selectable = [];

  const pushOption = (raw, key) => {
    const option = {
      value: raw.value,
      label: raw.label ?? String(raw.value),
      disabled: Boolean(raw.disabled),
    };
    const optionIndex = selectable.length;
    selectable.push(option);
    rows.push({ kind: 'option', option, optionIndex, key });
  };

  options.forEach((item, itemIndex) => {
    if (item && Array.isArray(item.options)) {
      rows.push({ kind: 'group', label: item.label, key: `group-${itemIndex}` });
      item.options.forEach((option, index) => pushOption(option, `${itemIndex}-${index}`));
    } else if (item) {
      pushOption(item, String(itemIndex));
    }
  });

  return { rows, selectable };
}

function ChevronIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <path d="m5 7.5 5 5 5-5" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0"
      aria-hidden="true"
    >
      <path d="m4.5 10.5 3.5 3.5 7.5-8" />
    </svg>
  );
}

/**
 * Accessible custom select with a styled listbox, crisp rotating chevron,
 * full keyboard support (arrows, Home/End, Enter/Space, Escape, typeahead)
 * and viewport-aware positioning that works inside native <dialog> modals.
 */
export default function Select({
  id,
  value,
  onChange,
  options = [],
  placeholder = 'Select an option',
  disabled = false,
  invalid = false,
  className = '',
  'aria-describedby': ariaDescribedBy,
}) {
  const generatedId = useId();
  const triggerId = id || `${generatedId}-trigger`;
  const listboxId = `${generatedId}-listbox`;

  const { rows, selectable } = useMemo(() => buildModel(options), [options]);

  const [open, setOpen] = useState(false);
  const isOpen = open && !disabled;
  const [activeIndex, setActiveIndex] = useState(-1);
  const [portalNode, setPortalNode] = useState(null);
  const [panelStyle, setPanelStyle] = useState(null);
  const [placement, setPlacement] = useState('bottom');

  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const typeaheadRef = useRef({ query: '', time: 0 });

  const selectedIndex = useMemo(
    () => selectable.findIndex((option) => sameValue(option.value, value)),
    [selectable, value],
  );
  const selectedOption = selectedIndex >= 0 ? selectable[selectedIndex] : null;
  const displayLabel = selectedOption ? selectedOption.label : placeholder;
  const showPlaceholder = !selectedOption;

  const firstEnabledIndex = useCallback(
    () => selectable.findIndex((option) => !option.disabled),
    [selectable],
  );

  const closePanel = useCallback((refocus = false) => {
    setOpen(false);
    setActiveIndex(-1);
    setPanelStyle(null);
    if (refocus) triggerRef.current?.focus();
  }, []);

  const openPanel = useCallback(
    (preferredIndex) => {
      if (disabled) return;
      const selected = selectable.findIndex(
        (option) => !option.disabled && sameValue(option.value, value),
      );
      const initial =
        typeof preferredIndex === 'number'
          ? preferredIndex
          : selected >= 0
            ? selected
            : firstEnabledIndex();
      setActiveIndex(initial);
      const dialog = triggerRef.current?.closest('dialog[open]');
      setPortalNode(dialog || document.body);
      setPanelStyle(null);
      setOpen(true);
    },
    [disabled, firstEnabledIndex, selectable, value],
  );

  const selectOption = useCallback(
    (option) => {
      if (!option || option.disabled) return;
      if (!sameValue(option.value, value)) onChange?.(option.value);
      closePanel(true);
    },
    [closePanel, onChange, value],
  );

  const moveActive = useCallback(
    (direction) => {
      if (selectable.length === 0) return;
      let next = activeIndex;
      for (let step = 0; step < selectable.length; step += 1) {
        next = (next + direction + selectable.length) % selectable.length;
        if (!selectable[next]?.disabled) {
          setActiveIndex(next);
          return;
        }
      }
    },
    [activeIndex, selectable],
  );

  const reposition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const panel = panelRef.current;
    const rect = trigger.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const maxWidth = Math.min(440, viewportWidth - VIEWPORT_PADDING * 2);

    const spaceBelow = Math.max(0, viewportHeight - rect.bottom - GAP - VIEWPORT_PADDING);
    const spaceAbove = Math.max(0, rect.top - GAP - VIEWPORT_PADDING);
    const naturalHeight = panel ? Math.min(panel.scrollHeight, MAX_PANEL_HEIGHT) : MAX_PANEL_HEIGHT;
    const placeTop = spaceBelow < naturalHeight && spaceAbove > spaceBelow;
    const availableHeight = placeTop ? spaceAbove : spaceBelow;
    const maxHeight = Math.max(96, Math.min(MAX_PANEL_HEIGHT, availableHeight));

    const panelWidth = panel ? panel.offsetWidth : Math.min(rect.width, maxWidth);
    let left = rect.left;
    if (left + panelWidth > viewportWidth - VIEWPORT_PADDING) {
      left = viewportWidth - VIEWPORT_PADDING - panelWidth;
    }
    left = Math.max(VIEWPORT_PADDING, left);

    setPlacement(placeTop ? 'top' : 'bottom');
    setPanelStyle({
      position: 'fixed',
      left: `${Math.round(left)}px`,
      minWidth: `${Math.round(Math.min(rect.width, maxWidth))}px`,
      maxWidth: `${Math.round(maxWidth)}px`,
      maxHeight: `${Math.round(maxHeight)}px`,
      ...(placeTop
        ? { bottom: `${Math.round(viewportHeight - rect.top + GAP)}px` }
        : { top: `${Math.round(rect.bottom + GAP)}px` }),
      zIndex: 60,
    });
  }, []);

  // Position the floating panel and keep it anchored while scrolling/resizing.
  useLayoutEffect(() => {
    if (!isOpen || !portalNode) return undefined;
    reposition();
    const frame = requestAnimationFrame(reposition);
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [isOpen, portalNode, reposition]);

  // Close on outside pointer interaction.
  useEffect(() => {
    if (!isOpen) return undefined;
    const handlePointerDown = (event) => {
      if (panelRef.current?.contains(event.target)) return;
      if (triggerRef.current?.contains(event.target)) return;
      closePanel(false);
    };
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => document.removeEventListener('pointerdown', handlePointerDown, true);
  }, [closePanel, isOpen]);

  // Close on Escape without letting the event close an enclosing modal.
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleEscape = (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      closePanel(true);
    };
    document.addEventListener('keydown', handleEscape, true);
    return () => document.removeEventListener('keydown', handleEscape, true);
  }, [closePanel, isOpen]);

  // Keep the active option visible inside the scrollable panel.
  useEffect(() => {
    if (!isOpen || activeIndex < 0) return;
    const node = panelRef.current?.querySelector(`[data-option-index="${activeIndex}"]`);
    node?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, isOpen]);

  const handleTypeahead = (key) => {
    const state = typeaheadRef.current;
    const now = Date.now();
    if (now - state.time > 600) state.query = '';
    state.query += key.toLowerCase();
    state.time = now;
    const match = selectable.findIndex(
      (option, index) =>
        !option.disabled &&
        index !== activeIndex &&
        option.label.toLowerCase().startsWith(state.query),
    );
    if (match >= 0) {
      if (!open) openPanel(match);
      else setActiveIndex(match);
    }
  };

  const handleKeyDown = (event) => {
    if (disabled) return;
    const { key, altKey, ctrlKey, metaKey } = event;

    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        openPanel();
      } else {
        moveActive(key === 'ArrowDown' ? 1 : -1);
      }
      return;
    }

    if (key === 'Home' || key === 'End') {
      if (!open) return;
      event.preventDefault();
      const start = key === 'Home' ? 0 : selectable.length - 1;
      const direction = key === 'Home' ? 1 : -1;
      let index = start;
      for (let step = 0; step < selectable.length; step += 1) {
        if (!selectable[index]?.disabled) {
          setActiveIndex(index);
          break;
        }
        index = (index + direction + selectable.length) % selectable.length;
      }
      return;
    }

    if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      if (!open) openPanel();
      else selectOption(selectable[activeIndex]);
      return;
    }

    if (key === 'Escape') {
      if (!open) return;
      event.preventDefault();
      event.stopPropagation();
      closePanel(true);
      return;
    }

    if (key === 'Tab') {
      if (open) closePanel(false);
      return;
    }

    if (!altKey && !ctrlKey && !metaKey && key.length === 1 && key.trim() !== '') {
      handleTypeahead(key);
    }
  };

  const activeOptionId =
    isOpen && activeIndex >= 0 ? `${generatedId}-option-${activeIndex}` : undefined;

  const panel = isOpen ? (
    <div
      ref={panelRef}
      data-placement={placement}
      className="dt-select-panel overflow-y-auto overscroll-contain rounded-xl border border-outline-variant bg-surface-container-high p-1.5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)]"
      style={
        panelStyle || {
          position: 'fixed',
          top: 0,
          left: 0,
          visibility: 'hidden',
        }
      }
    >
      <ul
        id={listboxId}
        role="listbox"
        aria-labelledby={triggerId}
        tabIndex={-1}
        className="m-0 list-none p-0"
      >
        {rows.map((row) => {
          if (row.kind === 'group') {
            return (
              <li
                key={row.key}
                role="presentation"
                className="px-2.5 pb-1 pt-2.5 font-label text-label-sm uppercase tracking-wider text-on-surface-variant first:pt-1.5"
              >
                {row.label}
              </li>
            );
          }

          const { option, optionIndex } = row;
          const isSelected = selectedIndex === optionIndex;
          const isActive = activeIndex === optionIndex;

          return (
            <li
              key={row.key}
              id={`${generatedId}-option-${optionIndex}`}
              role="option"
              aria-selected={isSelected}
              aria-disabled={option.disabled || undefined}
              data-option-index={optionIndex}
              onMouseEnter={() => {
                if (!option.disabled) setActiveIndex(optionIndex);
              }}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => selectOption(option)}
              className={classNames(
                'flex select-none items-center justify-between gap-3 rounded-lg px-2.5 py-2 font-body text-body-md transition-colors duration-100',
                option.disabled ? 'cursor-not-allowed opacity-45' : 'cursor-pointer',
                isSelected
                  ? 'bg-primary/15 font-medium text-primary'
                  : isActive
                    ? 'bg-surface-container-highest text-on-surface'
                    : 'text-on-surface',
              )}
            >
              <span className="min-w-0 flex-1 break-words">{option.label}</span>
              {isSelected ? <CheckIcon /> : <span className="h-4 w-4 shrink-0" aria-hidden="true" />}
            </li>
          );
        })}
      </ul>
    </div>
  ) : null;

  return (
    <>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listboxId : undefined}
        aria-activedescendant={activeOptionId}
        aria-invalid={invalid || undefined}
        aria-describedby={ariaDescribedBy}
        disabled={disabled}
        onClick={() => (isOpen ? closePanel(false) : openPanel())}
        onKeyDown={handleKeyDown}
        className={classNames(
          INPUT,
          invalid ? INPUT_ERROR : '',
          isOpen ? 'border-primary ring-4 ring-primary/12' : '',
          'relative flex items-center justify-between gap-2 pr-10 text-left',
          className,
        )}
      >
        <span
          className={classNames(
            'min-w-0 flex-1 truncate',
            showPlaceholder ? 'text-on-surface-variant/70' : '',
          )}
        >
          {displayLabel}
        </span>
        <span
          aria-hidden="true"
          className={classNames(
            'pointer-events-none absolute right-3 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded text-on-surface-variant transition-all duration-200',
            isOpen ? 'rotate-180 text-primary' : '',
          )}
        >
          <ChevronIcon />
        </span>
      </button>
      {portalNode ? createPortal(panel, portalNode) : null}
    </>
  );
}
