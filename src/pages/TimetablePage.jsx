import { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import PageHeader from '../components/ui/PageHeader';
import BlockFormModal from '../components/timetable/BlockFormModal';
import BlockAiChatModal from '../components/timetable/BlockAiChatModal';
import { useAppData } from '../context/data-context';
import {
  AI_CHAT_DAILY_FREE_LIMIT,
  DAY_END_MIN,
  DAY_START_MIN,
} from '../lib/constants';
import {
  clamp,
  formatBlockLength,
  formatDuration,
  formatShortDate,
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
  TILE,
} from '../lib/ui';

const HOUR_HEIGHT = 80;
const PX_PER_MIN = HOUR_HEIGHT / 60;
const TOTAL_HEIGHT = (DAY_END_MIN - DAY_START_MIN) * PX_PER_MIN;
const SNAP_MIN = 15;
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

/**
 * Converts blocks into pixel positions on the timeline. Blocks get a full
 * height proportional to their duration, and overlapping blocks (if any)
 * are laid out side-by-side in lanes.
 */
function layoutDayBlocks(blocks) {
  const layout = new Map();

  const items = blocks
    .map((block) => {
      const rawStart = timeToMinutes(block.startTime);
      const duration = Math.max(15, Number(block.durationMin) || 60);
      const start = clamp(rawStart, DAY_START_MIN, DAY_END_MIN);
      const end = clamp(start + duration, DAY_START_MIN, DAY_END_MIN);
      return { block, start, end: Math.max(end, start + 1), lane: 0 };
    })
    .filter((item) => item.end > item.start)
    .sort((a, b) => a.start - b.start || b.end - a.end);

  let cluster = [];
  let clusterEnd = -1;

  const flushCluster = () => {
    if (cluster.length === 0) return;

    const laneEnds = [];
    for (const item of cluster) {
      let lane = laneEnds.findIndex((laneEnd) => laneEnd <= item.start);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(item.end);
      } else {
        laneEnds[lane] = item.end;
      }
      item.lane = lane;
    }

    const laneCount = Math.max(1, laneEnds.length);
    for (const item of cluster) {
      layout.set(item.block.id, {
        top: (item.start - DAY_START_MIN) * PX_PER_MIN,
        height: (item.end - item.start) * PX_PER_MIN,
        left: (item.lane / laneCount) * 100,
        width: 100 / laneCount,
      });
    }

    cluster = [];
    clusterEnd = -1;
  };

  for (const item of items) {
    if (cluster.length === 0 || item.start < clusterEnd) {
      cluster.push(item);
      clusterEnd = Math.max(clusterEnd, item.end);
    } else {
      flushCluster();
      cluster.push(item);
      clusterEnd = item.end;
    }
  }
  flushCluster();

  return layout;
}

function BlockCard({ block, layout, dragging, onDragStart, onDragEnd, onToggle, onEdit, onDelete, onAskAi }) {
  const style = BLOCK_STATUS_STYLES[block.status] || BLOCK_STATUS_STYLES.upcoming;
  const endTime = getBlockEndTime(block);
  const actual = getBlockActual(block);

  const cardHeight = Math.max(layout.height - 4, 14);
  const density = cardHeight < 30 ? 'xs' : cardHeight < 64 ? 'sm' : 'md';
  const isXs = density === 'xs';
  const isSm = density === 'sm';

  const toggleClass =
    block.status === 'completed'
      ? 'border-transparent bg-tertiary text-on-tertiary'
      : block.status === 'missed'
        ? 'border-error bg-error/10 text-error'
        : block.status === 'in-progress'
          ? 'border-primary bg-primary/10 text-primary'
          : 'border-outline bg-transparent text-on-surface-variant';

  let timeSuffix = '';
  if (block.status === 'completed' || block.status === 'in-progress') {
    timeSuffix = ` · Actual: ${formatDuration(actual)}`;
  } else if (block.status === 'missed') {
    timeSuffix = ' · Missed';
  }

  const metaText = `${formatTime12(block.startTime)} – ${formatTime12(endTime)} (${formatBlockLength(block.durationMin)}) · ${block.category}${timeSuffix}`;

  const toggleButton = (
    <button
      type="button"
      draggable={false}
      onClick={(event) => {
        event.stopPropagation();
        onToggle(block.id);
      }}
      aria-label={
        block.status === 'completed'
          ? `Mark ${block.title} as not complete`
          : `Mark ${block.title} as complete`
      }
      title={block.status === 'completed' ? 'Reopen block' : 'Mark block complete'}
      className={`toggle-block-btn flex shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-150 ${
        isXs ? 'h-3.5 w-3.5' : isSm ? 'h-4 w-4' : 'mt-0.5 h-5 w-5'
      } ${toggleClass}`}
    >
      {block.status === 'completed' ? (
        <span
          className={`material-symbols-outlined ${isXs ? 'text-[9px]' : isSm ? 'text-[12px]' : 'text-[14px]'}`}
          aria-hidden="true"
        >
          check
        </span>
      ) : block.status === 'missed' ? (
        <span
          className={`material-symbols-outlined ${isXs ? 'text-[10px]' : isSm ? 'text-[14px]' : 'text-[18px]'}`}
          aria-hidden="true"
        >
          error
        </span>
      ) : null}
    </button>
  );

  const buttonSize = isXs ? 'h-4 w-4' : isSm ? 'h-6 w-6' : 'h-7 w-7';
  const iconSize = isXs ? 'text-[11px]' : isSm ? 'text-[15px]' : 'text-[16px]';

  const actionButtons = (
    <>
      <button
        type="button"
        draggable={false}
        onClick={(event) => {
          event.stopPropagation();
          onAskAi(block);
        }}
        aria-label={`Ask AI about block: ${block.title}`}
        title="Ask AI about this block"
        className={`ai-block-btn flex shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary ring-1 ring-primary/20 transition-colors hover:bg-primary/20 ${buttonSize}`}
      >
        <span className={`material-symbols-outlined ${iconSize}`} aria-hidden="true">
          auto_awesome
        </span>
      </button>
      <button
        type="button"
        draggable={false}
        onClick={(event) => {
          event.stopPropagation();
          onEdit(block);
        }}
        aria-label={`Edit block: ${block.title}`}
        title="Edit block"
        className={`edit-block-btn flex shrink-0 items-center justify-center rounded text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface ${buttonSize}`}
      >
        <span className={`material-symbols-outlined ${iconSize}`} aria-hidden="true">
          edit
        </span>
      </button>
      <button
        type="button"
        draggable={false}
        onClick={(event) => {
          event.stopPropagation();
          onDelete(block);
        }}
        aria-label={`Delete block: ${block.title}`}
        title="Delete block"
        className={`delete-block-btn flex shrink-0 items-center justify-center rounded text-on-surface-variant transition-colors hover:bg-error-container hover:text-on-error-container ${buttonSize}`}
      >
        <span className={`material-symbols-outlined ${iconSize}`} aria-hidden="true">
          delete
        </span>
      </button>
    </>
  );

  return (
    <div
      draggable
      onDragStart={(event) => onDragStart(event, block)}
      onDragEnd={onDragEnd}
      onClick={(event) => event.stopPropagation()}
      style={{
        top: layout.top + 2,
        height: cardHeight,
        left: `calc(${layout.left}% + 2px)`,
        width: `calc(${layout.width}% - 4px)`,
      }}
      className={`time-block group absolute z-10 cursor-grab overflow-hidden rounded-[12px] border shadow-sm backdrop-blur-[1px] transition-[opacity,box-shadow,border-color] duration-150 active:cursor-grabbing ${style.card} ${
        dragging ? 'opacity-40 shadow-inner' : 'hover:shadow-lg'
      }`}
      title={`${block.title} · ${formatTime12(block.startTime)} – ${formatTime12(endTime)} · Drag to reschedule`}
    >
      <span
        className="pointer-events-none absolute inset-y-0 left-0 w-[3px]"
        style={{ backgroundColor: style.accent }}
        aria-hidden="true"
      />
      {isXs ? (
        <div className="flex h-full items-center justify-between gap-1 px-1.5">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            {toggleButton}
            <p className="truncate font-title text-[11px] font-semibold leading-none text-on-surface">
              {block.title}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">{actionButtons}</div>
        </div>
      ) : isSm ? (
        <div className="flex h-full items-center justify-between gap-2 px-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {toggleButton}
            <div className="min-w-0 flex-1">
              <p className="truncate font-title text-body-md font-semibold leading-tight text-on-surface">
                {block.title}
              </p>
              <p className="truncate font-body text-[11px] leading-[14px] tabular-nums text-on-surface-variant">
                {metaText}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">{actionButtons}</div>
        </div>
      ) : (
        <div className="flex h-full items-start justify-between gap-3 p-2.5">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            {toggleButton}
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 break-words font-title text-title-md leading-tight text-on-surface">
                {block.title}
              </p>
              <p className="mt-0.5 line-clamp-2 break-words font-body text-body-sm tabular-nums text-on-surface-variant">
                {metaText}
              </p>
            </div>
          </div>
          <div className="flex h-full shrink-0 flex-col items-end justify-between gap-1">
            <span className={`${BADGE_BASE} ${style.badge}`}>{style.label}</span>
            <div className="flex items-center gap-0.5">{actionButtons}</div>
          </div>
        </div>
      )}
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
    aiChats,
    deleteAiChat,
    settings,
  } = useAppData();

  const now = useCurrentTime();
  const currentMinutes = nowInMinutes(now);
  const currentHour = Math.floor(currentMinutes / 60) * 60;
  const showNow = currentMinutes >= DAY_START_MIN && currentMinutes < DAY_END_MIN;

  const [blockModal, setBlockModal] = useState(null);
  const [blockToDelete, setBlockToDelete] = useState(null);
  const [aiBlock, setAiBlock] = useState(null);
  const [aiChatView, setAiChatView] = useState(null);
  const [chatToDelete, setChatToDelete] = useState(null);
  const isPro = settings?.plan === 'pro';
  const savedAiToday = (aiChats || []).filter((chat) => chat.date === todayKey).length;
  const aiRemaining = Math.max(0, AI_CHAT_DAILY_FREE_LIMIT - savedAiToday);
  const recentAiChats = useMemo(
    () =>
      [...(aiChats || [])]
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
        .slice(0, 6),
    [aiChats],
  );
  const [draggingId, setDraggingId] = useState(null);
  const [dragPreviewMinute, setDragPreviewMinute] = useState(null);
  const timelineRef = useRef(null);
  const grabOffsetRef = useRef(0);

  const layoutById = useMemo(() => layoutDayBlocks(todayBlocks), [todayBlocks]);

  const draggingBlock = useMemo(
    () => (draggingId ? todayBlocks.find((block) => block.id === draggingId) || null : null),
    [draggingId, todayBlocks],
  );

  const draggingDuration = Math.max(15, Number(draggingBlock?.durationMin) || 60);
  const previewTop =
    dragPreviewMinute === null ? 0 : (dragPreviewMinute - DAY_START_MIN) * PX_PER_MIN;
  const previewHeight = Math.max(draggingDuration * PX_PER_MIN - 4, 16);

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

  const handleConfirmDeleteChat = () => {
    if (!chatToDelete) return;
    deleteAiChat(chatToDelete.id);
    toast.success('Saved AI chat deleted');
    setChatToDelete(null);
  };

  const getDropMinute = (clientY, block) => {
    const timeline = timelineRef.current;
    if (!timeline || !block) return null;
    const rect = timeline.getBoundingClientRect();
    const duration = Math.max(15, Number(block.durationMin) || 60);
    const rawMinutes =
      DAY_START_MIN + (clientY - rect.top - grabOffsetRef.current) / PX_PER_MIN;
    const snapped = Math.round(rawMinutes / SNAP_MIN) * SNAP_MIN;
    return clamp(snapped, DAY_START_MIN, Math.max(DAY_START_MIN, DAY_END_MIN - duration));
  };

  const handleDragStart = (event, block) => {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', block.id);
    const rect = event.currentTarget.getBoundingClientRect();
    grabOffsetRef.current = event.clientY - rect.top;
    setDraggingId(block.id);
    setDragPreviewMinute(null);
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setDragPreviewMinute(null);
    grabOffsetRef.current = 0;
  };

  const handleTimelineDragOver = (event) => {
    if (!draggingId || !draggingBlock) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const minute = getDropMinute(event.clientY, draggingBlock);
    if (minute !== null && minute !== dragPreviewMinute) {
      setDragPreviewMinute(minute);
    }
  };

  const handleTimelineDragLeave = (event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setDragPreviewMinute(null);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    const id = event.dataTransfer.getData('text/plain') || draggingId;
    const block = todayBlocks.find((item) => item.id === id);
    const minute = block ? getDropMinute(event.clientY, block) : null;
    setDragPreviewMinute(null);
    setDraggingId(null);
    grabOffsetRef.current = 0;
    if (!block || minute === null) return;

    const targetTime = minutesToTime(minute);
    if (targetTime === block.startTime) return;

    try {
      moveBlock(id, targetTime);
      toast.success(`Moved “${block.title}” to ${formatTime12(targetTime)}`);
    } catch (error) {
      toast.error(error?.message || 'Could not move this block.');
    }
  };

  const handleTimelineClick = (event) => {
    if (draggingId || !timelineRef.current) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const rawMinutes = DAY_START_MIN + (event.clientY - rect.top) / PX_PER_MIN;
    const snapped = Math.round(rawMinutes / 30) * 30;
    const startMinute = clamp(snapped, DAY_START_MIN, DAY_END_MIN - 60);
    setBlockModal({ block: null, startTime: minutesToTime(startMinute) });
  };

  const nowTop = (currentMinutes - DAY_START_MIN) * PX_PER_MIN;

  return (
    <div className="dt-fade-in flex flex-col gap-6">
      <PageHeader
        eyebrow="Timetable"
        title="Daily Time-Blocking Calendar"
        description="05:00 AM – 12:00 AM · Drag blocks to reschedule · Click an empty time to add"
        actions={
          <>
            <div
              className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-[12px] border border-outline-variant/80 bg-surface-container-low/80 px-3.5 py-2.5"
              aria-label="Timetable status legend"
            >
              {LEGEND.map((item) => (
                <span key={item.label} className="inline-flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${item.dot}`} aria-hidden="true" />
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
          </>
        }
      />

      <section className={`${CARD} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/80 bg-surface-container-lowest/60 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/12 text-primary" aria-hidden="true">
              <span className="material-symbols-outlined text-[18px]">view_timeline</span>
            </span>
            <div>
              <p className="font-label text-label-lg font-semibold text-on-surface">Today’s timeline</p>
              <p className="font-body text-body-sm text-on-surface-variant">
                {todayBlocks.length} {todayBlocks.length === 1 ? 'block' : 'blocks'} ·{' '}
                {formatDuration(todayBlocks.reduce((sum, block) => sum + (Number(block.durationMin) || 0), 0))}{' '}
                scheduled
              </p>
            </div>
          </div>
          <span className="hidden items-center gap-1.5 font-body text-body-sm text-on-surface-variant sm:inline-flex">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">drag_indicator</span>
            Drag to move · click a slot to add
          </span>
        </div>
        <div
          id="timetable-rows"
          className="relative flex"
          style={{ height: `${TOTAL_HEIGHT}px` }}
        >
          <div className="relative w-20 shrink-0 border-r border-outline-variant bg-surface-container-lowest sm:w-28">
            {HOURS.map((hour) => {
              const top = (hour - DAY_START_MIN) * PX_PER_MIN;
              const isCurrent = showNow && currentHour === hour;
              return (
                <div
                  key={hour}
                  className="absolute inset-x-0 flex justify-end px-2 sm:px-3"
                  style={{ top: top + 6 }}
                >
                  <span
                    className={`font-mono text-mono-md tabular-nums ${
                      isCurrent ? 'font-semibold text-primary' : 'text-on-surface-variant'
                    }`}
                  >
                    {formatTime12(hour)}
                  </span>
                </div>
              );
            })}
          </div>

          <div
            ref={timelineRef}
            className="slot-dropzone relative flex-1"
            onDragOver={handleTimelineDragOver}
            onDragLeave={handleTimelineDragLeave}
            onDrop={handleDrop}
            onClick={handleTimelineClick}
          >
            {HOURS.map((hour) => {
              const top = (hour - DAY_START_MIN) * PX_PER_MIN;
              const isCurrent = showNow && currentHour === hour;
              const timeLabel = formatTime12(hour);
              return (
                <div
                  key={hour}
                  className={`timetable-slot pointer-events-none absolute inset-x-0 ${
                    hour === DAY_START_MIN ? '' : 'border-t border-outline-variant/70'
                  } ${isCurrent ? 'bg-primary/5' : ''}`}
                  style={{ top, height: HOUR_HEIGHT }}
                  data-hour={timeLabel}
                >
                  <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-outline-variant/35" />
                </div>
              );
            })}

            {todayBlocks.map((block) => {
              const layout = layoutById.get(block.id);
              if (!layout) return null;
              return (
                <BlockCard
                  key={block.id}
                  block={block}
                  layout={layout}
                  dragging={draggingId === block.id}
                  onDragStart={handleDragStart}
                  onDragEnd={handleDragEnd}
                  onToggle={handleToggle}
                  onEdit={(item) => setBlockModal({ block: item, startTime: item.startTime })}
                  onDelete={(item) => setBlockToDelete(item)}
                  onAskAi={(item) => setAiBlock(item)}
                />
              );
            })}

            {showNow ? (
              <div
                className="pointer-events-none absolute inset-x-0 z-20"
                style={{ top: nowTop }}
                aria-label={`Current time ${formatTimeFromDate(now)}`}
              >
                <div className="relative flex items-center">
                  <span className="absolute -left-1 h-2.5 w-2.5 rounded-full bg-primary-container ring-2 ring-surface-container-lowest" />
                  <div className="h-0.5 w-full bg-primary-container" />
                  <span className="absolute left-2 -top-2.5 rounded-full bg-primary-container px-2 py-0.5 font-mono text-label-sm font-semibold tabular-nums text-on-primary-container shadow-sm">
                    {formatTimeFromDate(now)}
                  </span>
                </div>
              </div>
            ) : null}

            {draggingBlock && dragPreviewMinute !== null ? (
              <div
                className="pointer-events-none absolute left-0.5 right-0.5 z-30 flex items-start rounded-lg border-2 border-dashed border-primary bg-primary/15 px-2.5 py-1.5 text-primary shadow-sm"
                style={{ top: previewTop + 2, height: previewHeight }}
              >
                {previewHeight >= 28 ? (
                  <span className="truncate font-label text-label-md font-semibold">
                    {formatTime12(dragPreviewMinute)} –{' '}
                    {formatTime12(dragPreviewMinute + draggingDuration)}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <section className={`${CARD} p-5`}>
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className="dt-icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-gradient-to-br from-primary-container to-secondary-container text-white"
              aria-hidden="true"
            >
              <span className="material-symbols-outlined text-[21px]">auto_awesome</span>
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-headline text-title-lg text-on-surface">Saved AI Chats</h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-label text-label-sm ${
                    isPro
                      ? 'border-tertiary/30 bg-tertiary/15 text-tertiary'
                      : 'border-outline-variant bg-surface-container-high text-on-surface-variant'
                  }`}
                >
                  {isPro ? 'Pro' : 'Free'}
                </span>
              </div>
              <p className="mt-0.5 font-body text-body-sm text-on-surface-variant">
                {isPro
                  ? 'Pro plan · unlimited saved AI chats.'
                  : `Free plan · ${aiRemaining} of ${AI_CHAT_DAILY_FREE_LIMIT} saved AI chats left today. Pro is unlimited.`}
              </p>
            </div>
          </div>
          {!isPro ? (
            <div
              className="flex items-center gap-1.5 pt-1"
              aria-label={`${savedAiToday} of ${AI_CHAT_DAILY_FREE_LIMIT} saved AI chats used today`}
            >
              {Array.from({ length: AI_CHAT_DAILY_FREE_LIMIT }, (_, index) => (
                <span
                  key={index}
                  className={`h-1.5 w-6 rounded-full ${
                    index < savedAiToday ? 'bg-primary-container' : 'bg-surface-container-highest'
                  }`}
                  aria-hidden="true"
                />
              ))}
            </div>
          ) : null}
        </header>

        {recentAiChats.length === 0 ? (
          <div className="mt-4 flex flex-col items-center gap-2 rounded-[14px] border border-dashed border-outline-variant bg-surface-container-lowest/50 px-4 py-7 text-center">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary"
              aria-hidden="true"
            >
              <span className="material-symbols-outlined text-[20px]">chat_bubble</span>
            </span>
            <p className="max-w-md font-body text-body-sm text-on-surface-variant">
              Tap the sparkle icon on any timetable block to ask AI what is inside its notes and
              activity, then save the conversation here.
            </p>
          </div>
        ) : (
          <ul className="mt-4 grid grid-cols-1 gap-2.5 lg:grid-cols-2">
            {recentAiChats.map((chat) => (
              <li
                key={chat.id}
                className={`${TILE} flex flex-wrap items-center justify-between gap-3 px-3.5 py-3 transition-colors duration-150 hover:border-primary/30 hover:bg-surface-container-high/60`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  <span
                    className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary"
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined text-[17px]">forum</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-title text-title-md font-semibold text-on-surface">
                      {chat.blockTitle}
                    </p>
                    <p className="truncate font-body text-body-sm text-on-surface-variant">
                      {formatShortDate(chat.date)}
                      {chat.blockMeta ? ` · ${chat.blockMeta}` : ''} · {chat.messages.length} messages
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAiChatView(chat)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-high px-3 py-1.5 font-label text-label-sm font-medium text-on-surface transition-colors hover:border-primary/35 hover:text-primary"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      chat
                    </span>
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => setChatToDelete(chat)}
                    aria-label={`Delete saved AI chat: ${chat.blockTitle}`}
                    title="Delete saved chat"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-outline-variant text-on-surface-variant transition-colors hover:border-error/35 hover:bg-error/12 hover:text-error"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      delete
                    </span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {aiBlock ? (
        <BlockAiChatModal block={aiBlock} onClose={() => setAiBlock(null)} />
      ) : null}

      {aiChatView ? (
        <BlockAiChatModal chat={aiChatView} onClose={() => setAiChatView(null)} />
      ) : null}

      {chatToDelete ? (
        <ConfirmDialog
          open
          title="Delete this saved AI chat?"
          description={
            <>
              This removes the saved AI conversation for{' '}
              <span className="font-semibold text-on-surface">{chatToDelete.blockTitle}</span> from
              your workspace. This action cannot be undone.
            </>
          }
          confirmLabel="Delete Chat"
          cancelLabel="Cancel"
          onConfirm={handleConfirmDeleteChat}
          onCancel={() => setChatToDelete(null)}
        />
      ) : null}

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
