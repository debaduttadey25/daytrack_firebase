import { formatDuration, formatShortDate } from '../../lib/dateUtils';
import { getGoalStatus } from '../../lib/metrics';
import {
  BADGE_BASE,
  GOAL_STATUS_STYLES,
  PRIORITY_STYLES,
} from '../../lib/ui';

function MetaChip({ icon, children }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-outline-variant/70 bg-surface-container-lowest/60 px-2 py-1 font-label text-label-sm text-on-surface-variant">
      <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
        {icon}
      </span>
      {children}
    </span>
  );
}

export default function GoalItem({ goal, onToggle, onEdit, onDelete, showDate = false }) {
  const status = getGoalStatus(goal);
  const statusStyle = GOAL_STATUS_STYLES[status];
  const priorityStyle = PRIORITY_STYLES[goal.priority] || PRIORITY_STYLES.Medium;
  const completed = Boolean(goal.completed);

  return (
    <article
      data-goal-id={goal.id}
      className={`goal-item group relative flex items-start justify-between gap-3 rounded-[14px] border p-4 transition-all duration-150 ${
        completed
          ? 'border-tertiary/20 bg-tertiary/[0.035] hover:border-tertiary/35'
          : 'border-outline-variant/80 bg-surface-container/60 hover:border-primary/35 hover:bg-surface-container-high/55'
      }`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        <input
          type="checkbox"
          checked={completed}
          onChange={() => onToggle(goal.id)}
          aria-label={
            completed
              ? `Mark ${goal.title} as not complete`
              : `Mark ${goal.title} as complete`
          }
          className="goal-checkbox mt-1 h-[17px] w-[17px] shrink-0 cursor-pointer rounded accent-primary-container"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3
              className={`goal-title min-w-0 break-words font-title text-title-md font-semibold text-on-surface ${
                completed ? 'line-through decoration-on-surface-variant/50 opacity-65' : ''
              }`}
            >
              {goal.title}
            </h3>
            <span className={`${BADGE_BASE} ${priorityStyle}`}>{goal.priority}</span>
          </div>

          {goal.description ? (
            <p className="break-words font-body text-body-sm text-on-surface-variant">
              {goal.description}
            </p>
          ) : null}

          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <MetaChip icon="schedule">{formatDuration(goal.durationMin)}</MetaChip>
            <MetaChip icon="sell">{goal.category}</MetaChip>
            {showDate && goal.date ? (
              <MetaChip icon="calendar_today">{formatShortDate(goal.date)}</MetaChip>
            ) : null}
            <span
              className={`${BADGE_BASE} goal-status ml-0.5 ${statusStyle.badge}`}
              role="status"
            >
              <span className="font-label text-label-sm">{statusStyle.label}</span>
            </span>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-0.5 opacity-80 transition-opacity group-hover:opacity-100">
        <button
          type="button"
          aria-label={`Edit goal: ${goal.title}`}
          title="Edit goal"
          onClick={() => onEdit(goal)}
          className="edit-goal-btn flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant transition-colors duration-150 hover:bg-surface-container-highest hover:text-on-surface"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            edit
          </span>
        </button>
        <button
          type="button"
          aria-label={`Delete goal: ${goal.title}`}
          title="Delete goal"
          onClick={() => onDelete(goal)}
          className="delete-goal-btn flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant transition-colors duration-150 hover:bg-error/15 hover:text-error"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            delete
          </span>
        </button>
      </div>
    </article>
  );
}
