import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import EmptyState from '../components/ui/EmptyState';
import PageHeader from '../components/ui/PageHeader';
import GoalFormModal from '../components/goals/GoalFormModal';
import GoalItem from '../components/goals/GoalItem';
import { useAppData } from '../context/data-context';
import { formatShortDate, timeToMinutes } from '../lib/dateUtils';
import { sortGoals } from '../lib/metrics';
import { BTN_PRIMARY, CARD, TILE } from '../lib/ui';

const FILTERS = [
  { key: 'today', label: 'Today' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
  { key: 'all', label: 'All' },
];

const EMPTY_COPY = {
  today: {
    icon: 'flag',
    title: 'No goals for today yet',
    description: 'Write down one or two outcomes that would make today feel complete.',
  },
  upcoming: {
    icon: 'event_upcoming',
    title: 'Nothing scheduled ahead',
    description: 'Plan a future goal now so tomorrow’s priorities are already clear.',
  },
  completed: {
    icon: 'task_alt',
    title: 'No completed goals yet',
    description: 'Check off a goal from today and it will show up here as proof of progress.',
  },
  all: {
    icon: 'checklist',
    title: 'Your goal list is empty',
    description: 'Add your first goal to start building momentum.',
  },
};

function StatCard({ icon, iconTone, label, value, hint, tone = 'text-on-surface' }) {
  return (
    <div className={`${CARD} flex flex-col gap-3 p-4`}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-label text-label-md text-on-surface-variant">{label}</span>
        <span
          className={`dt-icon-tile flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] ${iconTone}`}
          aria-hidden="true"
        >
          <span className="material-symbols-outlined text-[17px]">{icon}</span>
        </span>
      </div>
      <span className={`font-display text-[28px] font-bold leading-none tracking-tight tabular-nums ${tone}`}>
        {value}
      </span>
      {hint ? <span className="font-body text-body-sm text-on-surface-variant">{hint}</span> : null}
    </div>
  );
}

export default function GoalsPage() {
  const {
    data,
    todayKey,
    metrics,
    todayGoals,
    addGoal,
    updateGoal,
    toggleGoal,
    deleteGoal,
  } = useAppData();

  const [filter, setFilter] = useState('today');
  const [goalModal, setGoalModal] = useState(null);
  const [goalToDelete, setGoalToDelete] = useState(null);

  const counts = useMemo(() => {
    const goals = data.goals;
    return {
      today: goals.filter((goal) => goal.date === todayKey).length,
      upcoming: goals.filter((goal) => goal.date > todayKey).length,
      completed: goals.filter((goal) => goal.completed).length,
      all: goals.length,
    };
  }, [data.goals, todayKey]);

  const filteredGoals = useMemo(() => {
    const goals = data.goals;
    if (filter === 'today') {
      return sortGoals(goals.filter((goal) => goal.date === todayKey));
    }
    if (filter === 'upcoming') {
      return goals
        .filter((goal) => goal.date > todayKey)
        .sort((a, b) => {
          const byDate = a.date.localeCompare(b.date);
          if (byDate !== 0) return byDate;
          return (timeToMinutes(a.startTime) || 9999) - (timeToMinutes(b.startTime) || 9999);
        });
    }
    if (filter === 'completed') {
      return goals
        .filter((goal) => goal.completed)
        .sort((a, b) =>
          String(b.completedAt || b.date).localeCompare(String(a.completedAt || a.date)),
        );
    }
    return [...goals].sort((a, b) => {
      const byDate = b.date.localeCompare(a.date);
      if (byDate !== 0) return byDate;
      return (timeToMinutes(a.startTime) || 9999) - (timeToMinutes(b.startTime) || 9999);
    });
  }, [data.goals, filter, todayKey]);

  const allTimeCompleted = counts.completed;

  const handleToggle = (id) => {
    const goal = data.goals.find((item) => item.id === id);
    toggleGoal(id);
    if (goal) toast.success(goal.completed ? 'Goal reopened' : 'Goal marked as complete');
  };

  const focusForDate = (date) => {
    if (date === todayKey) return 'today';
    if (date > todayKey) return 'upcoming';
    return 'all';
  };

  const handleSubmit = (values) => {
    if (goalModal?.goal) {
      updateGoal(goalModal.goal.id, values);
      toast.success('Goal updated');
      if (!filteredGoals.some((goal) => goal.id === goalModal.goal.id)) {
        setFilter(focusForDate(values.date));
      }
    } else {
      addGoal(values);
      setFilter(focusForDate(values.date));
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

  const emptyCopy = EMPTY_COPY[filter];
  const showDate = filter !== 'today';

  return (
    <div className="dt-fade-in flex flex-col gap-6">
      <PageHeader
        eyebrow="Outcomes"
        title="My Goals"
        description="Capture outcomes, set priorities, and close the loop on what matters."
        actions={
          <button
            type="button"
            onClick={() => setGoalModal({ goal: null })}
            className={BTN_PRIMARY}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            Add Goal
          </button>
        }
      />

      <section aria-label="Today’s goal summary" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard
          icon="flag"
          iconTone="bg-primary/15 text-primary"
          label="Today’s Goals"
          value={metrics.totalGoals}
          hint={metrics.totalGoals === 0 ? 'Nothing planned yet' : 'On today’s list'}
        />
        <StatCard
          icon="task_alt"
          iconTone="bg-tertiary/15 text-tertiary"
          label="Completed Today"
          value={metrics.completedGoals}
          tone="text-tertiary"
          hint={`${metrics.completionRate}% completion rate`}
        />
        <StatCard
          icon="pending_actions"
          iconTone="bg-warning/15 text-warning"
          label="Still Open Today"
          value={metrics.pendingGoals}
          tone={metrics.pendingGoals > 0 ? 'text-warning' : 'text-tertiary'}
          hint={metrics.pendingGoals > 0 ? 'Ready to be closed out' : 'Everything checked off'}
        />
        <StatCard
          icon="emoji_events"
          iconTone="bg-secondary/15 text-secondary"
          label="Completed All-Time"
          value={allTimeCompleted}
          tone="text-primary"
          hint={`${counts.all} total ${counts.all === 1 ? 'goal' : 'goals'} captured`}
        />
      </section>

      <section className="flex flex-col gap-5">
        <header className={`${TILE} flex flex-wrap items-center justify-between gap-3 p-2.5`}>
          <div
            role="tablist"
            aria-label="Filter goals"
            className="dt-segmented flex flex-wrap gap-1"
          >
            {FILTERS.map((item) => {
              const isActive = filter === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setFilter(item.key)}
                  className={`inline-flex items-center gap-1.5 rounded-[9px] px-3 py-1.5 font-label text-label-md transition-all duration-150 ${
                    isActive
                      ? 'dt-segmented-active font-semibold text-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {item.label}
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                      isActive
                        ? 'bg-primary/15 text-primary'
                        : 'bg-surface-container-highest text-on-surface-variant'
                    }`}
                  >
                    {counts[item.key]}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="px-2 font-body text-body-sm text-on-surface-variant">
            {filter === 'today'
              ? `Today · ${formatShortDate(todayKey)}`
              : `${filteredGoals.length} ${filteredGoals.length === 1 ? 'goal' : 'goals'} shown`}
          </p>
        </header>

        <div className="flex flex-col gap-2.5">
          {filteredGoals.length === 0 ? (
            <EmptyState
              icon={emptyCopy.icon}
              title={emptyCopy.title}
              description={emptyCopy.description}
              action={
                filter !== 'completed' ? (
                  <button
                    type="button"
                    onClick={() => setGoalModal({ goal: null })}
                    className={BTN_PRIMARY}
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      add
                    </span>
                    Add Goal
                  </button>
                ) : null
              }
            />
          ) : (
            filteredGoals.map((goal) => (
              <GoalItem
                key={goal.id}
                goal={goal}
                showDate={showDate}
                onToggle={handleToggle}
                onEdit={(item) => setGoalModal({ goal: item })}
                onDelete={(item) => setGoalToDelete(item)}
              />
            ))
          )}
        </div>

        {filter === 'today' && todayGoals.length > 0 && metrics.pendingGoals === 0 ? (
          <p
            className="flex items-center gap-2 rounded-[12px] border border-tertiary/25 bg-tertiary/[0.07] px-4 py-3 font-body text-body-sm text-tertiary"
            role="status"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              celebration
            </span>
            Every goal on today’s list is complete. Anything else can wait until tomorrow.
          </p>
        ) : null}
      </section>

      {goalModal ? (
        <GoalFormModal
          goal={goalModal.goal}
          defaultDate={todayKey}
          onSubmit={handleSubmit}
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
