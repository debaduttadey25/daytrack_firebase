import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import BlockFormModal from '../components/timetable/BlockFormModal';
import { useAppData } from '../context/data-context';
import {
  DAY_END_MIN,
  DAY_START_MIN,
} from '../lib/constants';
import {
  formatBlockLength,
  formatDuration,
  formatTime12,
  formatTimeFromDate,
  minutesToTime,
  nowInMinutes,
  timeToMinutes,
} from '../lib/dateUtils';
import {
  getBlockActual,
  getBlockEndTime,
} from '../lib/metrics';
import {
  BADGE_BASE,
  BLOCK_STATUS_STYLES,
  BTN_PRIMARY,
  CARD,
} from '../lib/ui';

const HOURS = Array.from({ length: 19 }, (_, index) => DAY_START_MIN + index * 60);

const LEGEND = [
  { label: 'Completed', dot: 'bg-tertiary' },
  { label: 'Current', dot: 'bg-primary' },
  { label: 'Upcoming', dot: 'bg-warning' },
  { label: 'Missed', dot: 'bg-error' },
];

function useCurrentTime(intervalMs = 30_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(interval);
  }, [intervalMs]);
  return now;
}

function BlockCard({ block, dragging, onDragStart, onDragEnd, onToggle, onEdit, onDelete }) {
  const style = BLOCK_STATUS_STYLES[block.status] || BLOCK_STATUS_STYLES.upcoming;
  const endTime = getBlockEndTime(block);
  const actual = getBlockActual(block);

  const toggleClass =
    block.status === 'completed'
      ? 'bg-tertiary text-on-tertiary'
      : block.status === 'missed'
        ? 'text-error'
        : block.status === 'in-progress'
          ? 'border-2 border-primary bg-transparent text-primary'
          : 'border-2 border-outline bg-transparent';

  let timeSuffix = '';
  if (block.status === 'completed' || block.status === 'in-progress') {
    timeSuffix = ` · Actual: ${formatDuration(actual)}`;
  } else if (block.status === 'missed') {
    timeSuffix = ' · Missed';
  }

  return (
    <div
      draggable
      onDragStart={(event) => onDragStart(event, block)}
      onDragEnd={onDragEnd}
      className={`time-block flex cursor-grab flex-wrap items-center justify-between gap-3 rounded border p-3.5 transition-[opacity,box-shadow] duration-150 active:cursor-grabbing ${style.card} ${
        dragging ? 'opacity-50 shadow-inner' : ''
      }`}
      title="Drag to reschedule"
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <button
          type="button"
          draggable={false}
          onClick={() => onToggle(block.id)}
          aria-label={
            block.status === 'completed'
              ? `Mark ${block.title} as not complete`
              : `Mark ${block.title} as complete`
          }
          title={block.status === 'completed' ? 'Reopen block' : 'Mark block complete'}
          className={`toggle-block-btn mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-colors duration-150 ${toggleClass}`}
        >
          {block.status === 'completed' ? (
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              check
            </span>
          ) : block.status === 'missed' ? (
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              error
            </span>
          ) : null}
        </button>

        <div className="min-w-0 flex-1">
          <p className="break-words font-title text-title-md text-on-surface">{block.title}</p>
          <p className="mt-0.5 break-words font-body text-body-sm tabular-nums text-on-surface-variant">
            {formatTime12(block.startTime)} – {formatTime12(endTime)} (
            {formatBlockLength(block.durationMin)}) · {block.category}
            {timeSuffix}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
        <span className={`${BADGE_BASE} ${style.badge}`}>{style.label}</span>
        <button
          type="button"
          draggable={false}
          onClick={() => onEdit(block)}
          aria-label={`Edit block: ${block.title}`}
          title="Edit block"
          className="edit-block-btn flex h-7 w-7 items-center justify-center rounded text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            edit
          </span>
        </button>
        <button
          type="button"
          draggable={false}
          onClick={() => onDelete(block)}
          aria-label={`Delete block: ${block.title}`}
          title="Delete block"
          className="delete-block-btn flex h-7 w-7 items-center justify-center rounded text-on-surface-variant transition-colors hover:bg-error-container hover:text-on-error-container"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            delete
          </span>
        </button>
      </div>
    </div>
  );
}

export default function TimetablePage() {
  const {
    todayKey,
    todayBlocks,
    addBlock,
    updateBlock,
    toggleBlock,
    moveBlock,
    deleteBlock,
  } = useAppData();

  const now = useCurrentTime();
  const currentMinutes = nowInMinutes(now);
  const currentHour = Math.floor(currentMinutes / 60) * 60;
  const showNow = currentMinutes >= DAY_START_MIN && currentMinutes < DAY_END_MIN;

  const [blockModal, setBlockModal] = useState(null);
  const [blockToDelete, setBlockToDelete] = useState(null);
  const [draggingId, setDraggingId] = useState(null);
  const [dragOverHour, setDragOverHour] = useState(null);

  const blocksByHour = useMemo(() => {
    const map = new Map();
    for (const block of todayBlocks) {
      const bucket = Math.floor(timeToMinutes(block.startTime) / 60) * 60;
      if (!map.has(bucket)) map.set(bucket, []);
      map.get(bucket).push(block);
    }
    return map;
  }, [todayBlocks]);

  const handleSubmit = (values) => {
    if (blockModal?.block) {
      updateBlock(blockModal.block.id, values);
      toast.success('Time block updated');
    } else {
      addBlock(values);
      toast.success('Time block added to today’s timetable');
    }
    setBlockModal(null);
  };

  const handleToggle = (id) => {
    const block = todayBlocks.find((item) => item.id === id);
    toggleBlock(id);
    if (block) {
      toast.success(
        block.status === 'completed'
          ? `“${block.title}” reopened`
          : `“${block.title}” marked complete`,
      );
    }
  };

  const handleConfirmDelete = () => {
    if (!blockToDelete) return;
    deleteBlock(blockToDelete.id);
    toast.success('Time block removed');
    setBlockToDelete(null);
  };

  const handleDragStart = (event, block) => {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', block.id);
    setDraggingId(block.id);
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setDragOverHour(null);
  };

  const handleDragOver = (event, hour) => {
    if (draggingId === null) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (dragOverHour !== hour) setDragOverHour(hour);
  };

  const handleDragLeave = (event, hour) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setDragOverHour((previous) => (previous === hour ? null : previous));
    }
  };

  const handleDrop = (event, hour) => {
    event.preventDefault();
    const id = event.dataTransfer.getData('text/plain') || draggingId;
    setDragOverHour(null);
    setDraggingId(null);
    if (!id) return;

    const block = todayBlocks.find((item) => item.id === id);
    if (!block) return;

    const targetTime = minutesToTime(hour);
    if (timeToMinutes(block.startTime) === hour) return;

    try {
      moveBlock(id, targetTime);
      toast.success(`Moved “${block.title}” to ${formatTime12(targetTime)}`);
    } catch (error) {
      toast.error(error?.message || 'Could not move this block.');
    }
  };

  return (
    <div className="dt-fade-in flex flex-col gap-6">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-headline-md text-on-surface">
            Daily Time-Blocking Calendar
          </h2>
          <p className="font-body text-body-md text-on-surface-variant">
            05:00 AM – 12:00 AM · Drag blocks to reschedule or click to mark completed
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded border border-outline-variant bg-surface-container-low px-3 py-2"
            aria-label="Timetable status legend"
          >
            {LEGEND.map((item) => (
              <span key={item.label} className="inline-flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${item.dot}`} aria-hidden="true" />
                <span className="font-label text-label-sm text-on-surface-variant">{item.label}</span>
              </span>
            ))}
          </div>

          <button
            id="open-block-modal-btn"
            type="button"
            onClick={() => setBlockModal({ block: null, startTime: '09:00' })}
            className={BTN_PRIMARY}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            Add Time Block
          </button>
        </div>
      </section>

      <section className={`${CARD} overflow-hidden`}>
        <div id="timetable-rows" className="divide-y divide-outline-variant">
          {HOURS.map((hour) => {
            const hourBlocks = blocksByHour.get(hour) || [];
            const isCurrent = showNow && currentHour === hour;
            const isDragTarget = dragOverHour === hour;
            const timeLabel = formatTime12(hour);

            return (
              <div
                key={hour}
                className={`timetable-slot relative flex min-h-[60px] items-stretch ${
                  isCurrent ? 'bg-primary/5' : ''
                }`}
                data-hour={timeLabel}
              >
                <div className="flex w-20 shrink-0 items-start justify-end border-r border-outline-variant bg-surface-container-lowest px-2 py-3 sm:w-28 sm:px-3">
                  <span
                    className={`font-mono text-mono-md tabular-nums ${
                      isCurrent ? 'font-semibold text-primary' : 'text-on-surface-variant'
                    }`}
                  >
                    {timeLabel}
                  </span>
                </div>

                <div
                  className={`slot-dropzone flex flex-1 flex-col gap-2 p-2 transition-colors duration-150 ${
                    isDragTarget ? 'bg-primary/10 ring-1 ring-inset ring-primary/40' : ''
                  }`}
                  onDragOver={(event) => handleDragOver(event, hour)}
                  onDragLeave={(event) => handleDragLeave(event, hour)}
                  onDrop={(event) => handleDrop(event, hour)}
                >
                  {hourBlocks.map((block) => (
                    <BlockCard
                      key={block.id}
                      block={block}
                      dragging={draggingId === block.id}
                      onDragStart={handleDragStart}
                      onDragEnd={handleDragEnd}
                      onToggle={handleToggle}
                      onEdit={(item) => setBlockModal({ block: item, startTime: item.startTime })}
                      onDelete={(item) => setBlockToDelete(item)}
                    />
                  ))}

                  {hourBlocks.length === 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setBlockModal({ block: null, startTime: minutesToTime(hour) })
                      }
                      className="group flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left font-body text-body-sm text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface"
                      aria-label={`Add a time block at ${timeLabel}`}
                    >
                      <span>Open slot</span>
                      <span
                        className="material-symbols-outlined text-[16px] opacity-0 transition-opacity group-hover:opacity-100"
                        aria-hidden="true"
                      >
                        add
                      </span>
                    </button>
                  ) : null}

                  {isCurrent ? (
                    <div
                      className="flex items-center gap-2"
                      aria-label={`Current time ${formatTimeFromDate(now)}`}
                    >
                      <span className="rounded-full bg-primary-container px-2 py-0.5 font-mono text-label-sm font-semibold tabular-nums text-on-primary-container">
                        {formatTimeFromDate(now)} · NOW
                      </span>
                      <div className="h-0.5 flex-1 bg-primary-container" />
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {blockModal ? (
        <BlockFormModal
          block={blockModal.block}
          defaultStartTime={blockModal.startTime}
          onSubmit={handleSubmit}
          onClose={() => setBlockModal(null)}
        />
      ) : null}

      {blockToDelete ? (
        <ConfirmDialog
          open
          title="Delete this time block?"
          description={
            <>
              This removes{' '}
              <span className="font-semibold text-on-surface">{blockToDelete.title}</span> (
              {formatTime12(blockToDelete.startTime)} – {formatTime12(getBlockEndTime(blockToDelete))})
              from {blockToDelete.date === todayKey ? 'today’s' : 'the'} timetable. This action cannot
              be undone.
            </>
          }
          confirmLabel="Delete Block"
          cancelLabel="Cancel"
          onConfirm={handleConfirmDelete}
          onCancel={() => setBlockToDelete(null)}
        />
      ) : null}
    </div>
  );
}
