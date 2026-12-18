import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import ProgressRing from '../components/ui/ProgressRing';
import GoalFormModal from '../components/goals/GoalFormModal';
import GoalItem from '../components/goals/GoalItem';
import { useAppData } from '../context/data-context';
import {
  clamp,
  formatDuration,
  formatShortDate,
  formatTime12,
} from '../lib/dateUtils';
import {
  getBlockActual,
  getBlockEndTime,
  isProductiveBlock,
} from '../lib/metrics';
import {
  BADGE_BASE,
  BLOCK_STATUS_STYLES,
  BTN_PRIMARY,
  CARD,
  CARD_INTERACTIVE,
  TILE,
} from '../lib/ui';

const BAR_FILLS = [
  'bg-primary/60',
  'bg-secondary/70',
  'bg-primary/60',
  'bg-tertiary/80',
  'bg-secondary/60',
  'bg-tertiary/70',
];

function KpiCard({ label, icon, iconTone, children }) {
  return (
    <article className={`${CARD_INTERACTIVE} flex h-full flex-col justify-between gap-4 p-5`}>
      <header className="flex items-center justify-between gap-2">
        <span className="font-label text-label-md font-medium text-on-surface-variant">{label}</span>
        <span
          className={`dt-icon-tile flex h-9 w-9 items-center justify-center rounded-[11px] ${iconTone}`}
          aria-hidden="true"
        >
          <span className="material-symbols-outlined text-[19px]">{icon}</span>
        </span>
      </header>
      <div className="flex flex-col gap-1.5">{children}</div>
    </article>
  );
}

function ScheduleRow({ block }) {
  const style = BLOCK_STATUS_STYLES[block.status] || BLOCK_STATUS_STYLES.upcoming;
  const endTime = getBlockEndTime(block);
  const actual = getBlockActual(block);

  let timeLabel = `Planned: ${formatDuration(block.durationMin)}`;
  let timeTone = 'text-on-surface-variant';
  if (block.status === 'completed') {
    timeLabel = `Actual: ${formatDuration(actual)}`;
    timeTone = 'text-tertiary';
  } else if (block.status === 'in-progress') {
    timeLabel = `Elapsed: ${formatDuration(actual)}`;
    timeTone = 'text-primary';
  } else if (block.status === 'missed') {
    timeLabel = `Actual: ${formatDuration(actual)}`;
    timeTone = 'text-error';
  }

  const clockTone =
    block.status === 'in-progress'
      ? 'font-semibold text-primary'
      : block.status === 'missed'
        ? 'text-error'
        : 'text-on-surface-variant';

  return (
    <div className="group flex items-stretch gap-3">
      <div className="w-[68px] shrink-0 pt-3 text-right">
        <span className={`font-mono text-mono-md tabular-nums ${clockTone}`}>
          {formatTime12(block.startTime)}
        </span>
      </div>
      <div className="relative flex w-4 shrink-0 items-start justify-center">
        <span
          className="absolute bottom-0 top-4 w-px bg-outline-variant/70"
          aria-hidden="true"
        />
        <span
          className="relative mt-4 h-2.5 w-2.5 rounded-full ring-4 ring-surface-container-low"
          style={{ backgroundColor: style.accent }}
          aria-hidden="true"
        />
      </div>
      <div
        className={`min-w-0 flex-1 rounded-[12px] border p-3.5 transition-colors duration-150 ${style.card}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="min-w-0 break-words font-title text-title-md text-on-surface">
            {block.title}
          </span>
          <span className={`${BADGE_BASE} ${style.badge}`}>{style.label}</span>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-on-surface-variant">
          <span className="font-label text-label-sm">
            {formatTime12(block.startTime)} – {formatTime12(endTime)} · {block.category}
          </span>
          <span className={`shrink-0 font-mono text-mono-md tabular-nums ${timeTone}`}>
            {timeLabel}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const {
    todayKey,
    metrics,
    weeklySeries,
    todayGoals,
    todayBlocks,
    addGoal,
    updateGoal,
    toggleGoal,
    deleteGoal,
  } = useAppData();

  const [goalModal, setGoalModal] = useState(null);
  const [goalToDelete, setGoalToDelete] = useState(null);

  const weeklyAverage = useMemo(() => {
    if (weeklySeries.length === 0) return 0;
    const total = weeklySeries.reduce((sum, day) => sum + day.completionRate, 0);
    return Math.round(total / weeklySeries.length);
  }, [weeklySeries]);

  const scheduledBlocks = useMemo(
    () => todayBlocks.filter((block) => isProductiveBlock(block)),
    [todayBlocks],
  );

  const scoreDelta = metrics.scoreDelta;
  const deltaLabel =
    scoreDelta === null
      ? 'No baseline yet'
      : `${scoreDelta >= 0 ? '+' : ''}${scoreDelta}% vs yesterday`;
  const deltaTone =
    scoreDelta === null ? 'text-on-surface-variant' : scoreDelta >= 0 ? 'text-tertiary' : 'text-warning';

  const focusBarWidth = clamp(metrics.focusRate, 0, 100);

  const varianceLabel =
    metrics.plannedMinutes === 0
      ? 'Schedule a productive block to begin'
      : metrics.variance > 0
        ? `${formatDuration(metrics.variance)} variance remaining`
        : metrics.variance < 0
          ? `${formatDuration(Math.abs(metrics.variance))} over plan`
          : 'Right on plan';

  const handleToggleGoal = (id) => {
    const goal = todayGoals.find((item) => item.id === id);
    toggleGoal(id);
    if (goal) toast.success(goal.completed ? 'Goal reopened' : 'Goal marked as complete');
  };

  const handleGoalSubmit = (values) => {
    if (goalModal?.goal) {
      updateGoal(goalModal.goal.id, values);
      toast.success('Goal updated');
    } else {
      addGoal(values);
      toast.success(
        values.date === todayKey
          ? 'Goal added to today’s plan'
          : `Goal scheduled for ${formatShortDate(values.date)}`,
      );
    }
    setGoalModal(null);
  };

  const handleConfirmDelete = () => {
    if (!goalToDelete) return;
    deleteGoal(goalToDelete.id);
    toast.success('Goal removed');
    setGoalToDelete(null);
  };

  return (
    <div className="dt-fade-in flex flex-col gap-6">
      {/* Productivity Overview Cards */}
      <section
        aria-label="Productivity Overview"
        className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <KpiCard
          label="Today’s Goals"
          icon="flag"
          iconTone="bg-primary/15 text-primary"
        >
          <div className="flex flex-wrap items-baseline gap-2">
            <span
              id="kpi-goals-completed"
              className="font-display text-[30px] font-bold leading-none tracking-tight tabular-nums text-on-surface"
            >
              {metrics.completedGoals} / {metrics.totalGoals}
            </span>
            <span className="font-label text-label-md tabular-nums text-tertiary">
              {metrics.completionRate}% done
            </span>
          </div>
          <p id="kpi-goals-sub" className="font-body text-body-sm tabular-nums text-on-surface-variant">
            {metrics.completedGoals} completed · {metrics.pendingGoals} pending
          </p>
        </KpiCard>

        <KpiCard
          label="Productivity Score"
          icon="insights"
          iconTone="bg-secondary/15 text-secondary"
        >
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="font-display text-[30px] font-bold leading-none tracking-tight tabular-nums text-on-surface">
              {metrics.score}%
            </span>
            <span className={`font-label text-label-md tabular-nums ${deltaTone}`}>
              {deltaLabel}
            </span>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant">
            {metrics.topCategory
              ? `Strongest focus in ${metrics.topCategory.category}`
              : 'Log a focus block to reveal your strongest category'}
          </p>
        </KpiCard>

        <KpiCard
          label="Focus Time"
          icon="timelapse"
          iconTone="bg-tertiary/15 text-tertiary"
        >
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="font-display text-[30px] font-bold leading-none tracking-tight tabular-nums text-on-surface">
              {formatDuration(metrics.focusMinutes)}
            </span>
            <span className="font-label text-label-md tabular-nums text-on-surface-variant">
              / {formatDuration(metrics.focusTargetMin)} target
            </span>
          </div>
          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-highest"
            role="progressbar"
            aria-label="Daily focus target progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={focusBarWidth}
          >
            <div
              className="h-full rounded-full bg-tertiary transition-[width] duration-500"
              style={{ width: `${focusBarWidth}%` }}
            />
          </div>
        </KpiCard>

        <KpiCard
          label="Time Utilization"
          icon="schedule"
          iconTone="bg-primary/15 text-primary"
        >
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="font-display text-[30px] font-bold leading-none tracking-tight tabular-nums text-on-surface">
              {formatDuration(metrics.productiveMinutes)}
            </span>
            <span className="font-label text-label-md tabular-nums text-primary">
              {metrics.plannedMinutes > 0
                ? `${metrics.utilization}% of ${formatDuration(metrics.plannedMinutes)} planned`
                : 'No attempted blocks yet'}
            </span>
          </div>
          <p className="font-body text-body-sm tabular-nums text-on-surface-variant">
            {varianceLabel}
          </p>
        </KpiCard>
      </section>

      {/* Primary 12-column grid */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        <div className="flex flex-col gap-6 xl:col-span-7">
          <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-12">
            {/* Today's Progress */}
            <article className={`${CARD} flex h-full flex-col items-center justify-between gap-5 p-5 md:col-span-5`}>
              <header className="flex w-full flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                <h2 className="whitespace-nowrap font-headline text-title-lg text-on-surface">
                  Today’s Progress
                </h2>
                <span className="whitespace-nowrap rounded-full border border-outline-variant bg-surface-container px-2.5 py-1 font-label text-label-sm text-on-surface-variant">
                  Daily Target
                </span>
              </header>

              <ProgressRing
                value={metrics.completionRate}
                className="h-44 w-44"
                stroke={11}
                label={`${metrics.completionRate}% of today’s goals complete`}
              >
                <span
                  id="progress-ring-pct"
                  className="font-display text-[34px] font-bold leading-none tabular-nums tracking-tight text-on-surface"
                >
                  {metrics.completionRate}%
                </span>
                <span className="mt-1.5 font-label text-label-sm uppercase tracking-[0.14em] text-on-surface-variant">
                  Completed
                </span>
              </ProgressRing>

              <div className="flex w-full flex-col gap-1.5 text-center">
                <p id="progress-ring-summary" className="font-body text-body-md font-medium tabular-nums text-on-surface">
                  {metrics.totalGoals > 0
                    ? `${metrics.completedGoals} of ${metrics.totalGoals} goals completed`
                    : 'No goals planned for today'}
                </p>
                <p id="progress-ring-remaining" className="font-body text-body-sm tabular-nums text-on-surface-variant">
                  {metrics.totalGoals === 0
                    ? 'Add a goal to start tracking'
                    : metrics.pendingGoals === 0
                      ? 'All goals complete — strong finish'
                      : `${metrics.pendingGoals} ${metrics.pendingGoals === 1 ? 'goal' : 'goals'} remaining`}
                </p>
              </div>
            </article>

            {/* Weekly Productivity */}
            <article className={`${CARD} flex h-full flex-col justify-between gap-5 p-5 md:col-span-7`}>
              <header className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-headline text-title-lg text-on-surface">Weekly Productivity</h2>
                  <p className="font-body text-body-sm text-on-surface-variant">Daily completion rate</p>
                </div>
                <span className="rounded-full border border-tertiary/25 bg-tertiary/10 px-2.5 py-1 font-mono text-mono-md tabular-nums text-tertiary">
                  Avg {weeklyAverage}%
                </span>
              </header>

              <div
                className="flex h-44 items-end justify-between gap-2 px-1 pt-4 sm:gap-3"
                role="list"
                aria-label="Daily completion rate over the last seven days"
              >
                {weeklySeries.map((day, index) => {
                  const height = clamp(day.completionRate, 0, 100);
                  return (
                    <div
                      key={day.dateKey}
                      role="listitem"
                      className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                    >
                      <span
                        className={`font-label text-label-sm tabular-nums ${
                          day.isToday ? 'font-semibold text-primary' : 'text-on-surface-variant'
                        }`}
                      >
                        {day.completionRate}%
                      </span>
                      <div
                        className="flex h-[100px] w-full max-w-[30px] items-end overflow-hidden rounded-md bg-surface-container-high"
                        title={`${day.shortDate}: ${day.completionRate}% completion · ${formatDuration(day.focusMinutes)} focus`}
                      >
                        <div
                          className={`w-full rounded-md transition-[height] duration-500 ${
                            day.isToday ? 'bg-primary-container' : BAR_FILLS[index % BAR_FILLS.length]
                          }`}
                          style={{
                            height: `${height}%`,
                            minHeight: height > 0 ? '4px' : '0px',
                          }}
                        />
                      </div>
                      <span
                        className={`font-label text-label-sm ${
                          day.isToday ? 'font-semibold text-primary' : 'text-on-surface-variant'
                        }`}
                      >
                        {day.dayLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </article>
          </div>

          {/* Today's Goals */}
          <section id="goals-section" className={`${CARD} flex flex-col gap-4 p-5`}>
            <header className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-headline text-title-lg text-on-surface">Today’s Goals</h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Track completion, priority, and estimated effort
                </p>
              </div>
              <button
                id="open-add-goal-btn"
                type="button"
                onClick={() => setGoalModal({ goal: null })}
                className={BTN_PRIMARY}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  add
                </span>
                Add Goal
              </button>
            </header>

            <div id="goals-list" className="flex flex-col gap-2.5">
              {todayGoals.length === 0 ? (
                <EmptyState
                  compact
                  icon="flag"
                  title="No goals for today yet"
                  description="Start with one meaningful outcome. You can always add more as the day takes shape."
                  action={
                    <button
                      type="button"
                      onClick={() => setGoalModal({ goal: null })}
                      className={BTN_PRIMARY}
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        add
                      </span>
                      Add your first goal
                    </button>
                  }
                />
              ) : (
                todayGoals.map((goal) => (
                  <GoalItem
                    key={goal.id}
                    goal={goal}
                    onToggle={handleToggleGoal}
                    onEdit={(item) => setGoalModal({ goal: item })}
                    onDelete={(item) => setGoalToDelete(item)}
                  />
                ))
              )}
            </div>
          </section>
        </div>

        {/* Today's Schedule */}
        <section className={`${CARD} flex flex-col gap-4 p-5 xl:col-span-5`}>
          <header className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">Today’s Schedule</h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Planned blocks &amp; actual time spent
              </p>
            </div>
            <Link
              to="/timetable"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 font-label text-label-md text-primary transition-colors hover:bg-primary/10"
            >
              <span>Full timetable</span>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </header>

          {scheduledBlocks.length === 0 ? (
            <EmptyState
              compact
              icon="calendar_today"
              title="No blocks planned"
              description="Shape your day in the timetable and track the time you actually spend."
              action={
                <Link to="/timetable" className={BTN_PRIMARY}>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    add
                  </span>
                  Open timetable
                </Link>
              }
            />
          ) : (
            <div className={`${TILE} flex flex-col gap-0.5 p-3.5`}>
              {scheduledBlocks.map((block) => (
                <ScheduleRow key={block.id} block={block} />
              ))}
            </div>
          )}
        </section>
      </div>

      {goalModal ? (
        <GoalFormModal
          goal={goalModal.goal}
          defaultDate={todayKey}
          onSubmit={handleGoalSubmit}
          onClose={() => setGoalModal(null)}
        />
      ) : null}

      {goalToDelete ? (
        <ConfirmDialog
          open
          title="Delete this goal?"
          description={
            <>
              This removes{' '}
              <span className="font-semibold text-on-surface">{goalToDelete.title}</span> from your
              list. This action cannot be undone.
            </>
          }
          confirmLabel="Delete Goal"
          cancelLabel="Cancel"
          onConfirm={handleConfirmDelete}
          onCancel={() => setGoalToDelete(null)}
        />
      ) : null}
    </div>
  );
}
