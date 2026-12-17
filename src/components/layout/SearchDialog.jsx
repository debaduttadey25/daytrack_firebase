import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from '../ui/Modal';
import { useAppData } from '../../context/data-context';
import { NAV_ITEMS } from '../../lib/constants';
import { formatShortDate, formatTime12 } from '../../lib/dateUtils';
import { getBlockEndTime } from '../../lib/metrics';
import { BLOCK_STATUS_STYLES } from '../../lib/ui';

const TYPE_LABELS = { page: 'Pages', goal: 'Goals', block: 'Schedule' };

// Settings is reachable from the profile block in the sidebar, so it is not a
// primary nav item, but it stays searchable from the command palette.
const SEARCH_PAGES = [
  ...NAV_ITEMS,
  { to: '/settings', label: 'Settings', icon: 'settings' },
];

export default function SearchDialog({ onClose }) {
  const { data, todayKey, todayBlocks } = useAppData();
  const navigate = useNavigate();
  const headingId = useId();
  const inputRef = useRef(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchesQuery = (text) => !q || String(text).toLowerCase().includes(q);

    const pageResults = SEARCH_PAGES.filter((item) => matchesQuery(item.label)).map((item) => ({
      key: `page-${item.to}`,
      type: 'page',
      id: item.to,
      title: item.label,
      subtitle: 'Open workspace page',
      icon: item.icon,
      to: item.to,
    }));

    const goalPool = q
      ? data.goals
      : data.goals.filter((goal) => goal.date === todayKey && !goal.completed);
    const goalResults = goalPool
      .filter((goal) =>
        matchesQuery([goal.title, goal.description, goal.category, goal.notes].join(' ')),
      )
      .slice(0, q ? 8 : 3)
      .map((goal) => ({
        key: `goal-${goal.id}`,
        type: 'goal',
        id: goal.id,
        title: goal.title,
        subtitle: `${goal.completed ? 'Completed' : 'Open'} · ${goal.category} · ${formatShortDate(goal.date)}`,
        icon: 'check_circle',
        to: '/goals',
      }));

    const blockPool = q
      ? [...data.blocks].sort((a, b) =>
          `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`),
        )
      : todayBlocks.filter((block) => block.status !== 'completed');
    const blockResults = blockPool
      .filter((block) =>
        matchesQuery([block.title, block.category, block.notes, block.date].join(' ')),
      )
      .slice(0, q ? 6 : 4)
      .map((block) => ({
        key: `block-${block.id}`,
        type: 'block',
        id: block.id,
        title: block.title,
        subtitle: `${formatTime12(block.startTime)} – ${formatTime12(getBlockEndTime(block))} · ${block.category} · ${
          BLOCK_STATUS_STYLES[block.status]?.label || 'Upcoming'
        }${block.date !== todayKey ? ` · ${formatShortDate(block.date)}` : ''}`,
        icon: 'calendar_today',
        to: '/timetable',
      }));

    return [...pageResults, ...goalResults, ...blockResults];
  }, [query, data.goals, data.blocks, todayBlocks, todayKey]);

  const safeActiveIndex = activeIndex < results.length ? activeIndex : 0;

  const handleSelect = (result) => {
    if (!result) return;
    onClose();
    navigate(result.to);
  };

  const handleInputKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (results.length === 0) return;
      setActiveIndex((safeActiveIndex + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (results.length === 0) return;
      setActiveIndex((safeActiveIndex - 1 + results.length) % results.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      handleSelect(results[safeActiveIndex]);
    }
  };

  let lastType = null;

  return (
    <Modal open onClose={onClose} labelledBy={headingId} className="max-w-xl">
      <div className="overflow-hidden rounded-lg bg-surface-container">
        <h2 id={headingId} className="sr-only">
          Search DayTrack
        </h2>

        <div className="flex items-center gap-3 border-b border-outline-variant px-4 py-3">
          <span className="material-symbols-outlined text-[20px] text-on-surface-variant" aria-hidden="true">
            search
          </span>
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="dt-search-results"
            aria-autocomplete="list"
            aria-activedescendant={results.length > 0 ? `dt-search-option-${safeActiveIndex}` : undefined}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Search goals, schedule blocks, or pages..."
            className="min-w-0 flex-1 border-none bg-transparent p-0 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-0"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="rounded border border-outline-variant bg-surface-container-high px-2 py-1 font-mono text-[11px] text-on-surface-variant transition-colors hover:text-on-surface"
          >
            Esc
          </button>
        </div>

        <div
          id="dt-search-results"
          role="listbox"
          aria-label="Search results"
          className="max-h-[58vh] overflow-y-auto p-2"
        >
          {results.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <span className="material-symbols-outlined text-[30px] text-on-surface-variant" aria-hidden="true">
                search_off
              </span>
              <p className="font-label text-label-lg text-on-surface">No matches found</p>
              <p className="max-w-xs font-body text-body-sm text-on-surface-variant">
                Try a shorter keyword, a category like “Study”, or a page name like “Reports”.
              </p>
            </div>
          ) : (
            results.map((result, index) => {
              const showHeading = result.type !== lastType;
              lastType = result.type;
              const isActive = index === safeActiveIndex;
              return (
                <Fragment key={result.key}>
                  {showHeading ? (
                    <p className="px-3 pb-1 pt-3 font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                      {TYPE_LABELS[result.type]}
                    </p>
                  ) : null}
                  <button
                    id={`dt-search-option-${index}`}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onClick={() => handleSelect(result)}
                    onMouseEnter={() => setActiveIndex(index)}
                    className={`flex w-full items-center gap-3 rounded px-3 py-2.5 text-left transition-colors duration-150 ${
                      isActive
                        ? 'bg-surface-container-high text-on-surface'
                        : 'text-on-surface-variant hover:bg-surface-container'
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded ${
                        isActive && result.type === 'page'
                          ? 'bg-primary/15 text-primary'
                          : 'bg-surface-container-highest text-on-surface-variant'
                      }`}
                      aria-hidden="true"
                    >
                      <span className="material-symbols-outlined text-[18px]">{result.icon}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-label text-label-lg text-on-surface">
                        {result.title}
                      </span>
                      <span className="mt-0.5 block truncate font-body text-body-sm text-on-surface-variant">
                        {result.subtitle}
                      </span>
                    </span>
                    <span
                      className={`material-symbols-outlined text-[18px] ${
                        isActive ? 'text-primary' : 'text-on-surface-variant/50'
                      }`}
                      aria-hidden="true"
                    >
                      arrow_forward
                    </span>
                  </button>
                </Fragment>
              );
            })
          )}
        </div>

        <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-outline-variant px-4 py-2.5 font-label text-label-sm text-on-surface-variant">
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded border border-outline-variant bg-surface-container-high px-1.5 py-0.5 font-mono text-[10px]">↑</kbd>
            <kbd className="rounded border border-outline-variant bg-surface-container-high px-1.5 py-0.5 font-mono text-[10px]">↓</kbd>
            navigate
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded border border-outline-variant bg-surface-container-high px-1.5 py-0.5 font-mono text-[10px]">Enter</kbd>
            open
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="rounded border border-outline-variant bg-surface-container-high px-1.5 py-0.5 font-mono text-[10px]">Esc</kbd>
            close
          </span>
        </footer>
      </div>
    </Modal>
  );
}
