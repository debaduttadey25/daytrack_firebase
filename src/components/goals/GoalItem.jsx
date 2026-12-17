import { formatDuration, formatShortDate } from '../../lib/dateUtils';
import { getGoalStatus } from '../../lib/metrics';
import {
  BADGE_BASE,
  GOAL_STATUS_STYLES,
  PRIORITY_STYLES,
} from '../../lib/ui';

export default function GoalItem({ goal, onToggle, onEdit, onDelete, showDate = false }) {
  const status = getGoalStatus(goal);
  const statusStyle = GOAL_STATUS_STYLES[status];
  const priorityStyle = PRIORITY_STYLES[goal.priority] || PRIORITY_STYLES.Medium;

  return (
    <article
      data-goal-id={goal.id}
      className="goal-item flex items-start justify-between gap-3 rounded border border-outline-variant bg-surface-container p-4 transition-colors duration-150 hover:border-primary/40"
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <input
          type="checkbox"
          checked={Boolean(goal.completed)}
          onChange={() => onToggle(goal.id)}
          aria-label={
            goal.completed
              ? `Mark ${goal.title} as not complete`
              : `Mark ${goal.title} as complete`
          }
          className="goal-checkbox mt-1 h-4 w-4 shrink-0 cursor-pointer rounded accent-primary-container"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3
              className={`goal-title min-w-0 break-words font-title text-title-md text-on-surface ${
                goal.completed ? 'line-through opacity-75' : ''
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

          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="font-mono text-mono-md tabular-nums text-on-surface-variant">
              {formatDuration(goal.durationMin)}
            </span>
            <span className="inline-flex items-center gap-1 font-label text-label-sm text-on-surface-variant">
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                sell
              </span>
              {goal.category}
            </span>
            {showDate && goal.date ? (
              <span className="inline-flex items-center gap-1 font-label text-label-sm text-on-surface-variant">
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  calendar_today
                </span>
                {formatShortDate(goal.date)}
              </span>
            ) : null}
            <span className={`${BADGE_BASE} goal-status ${statusStyle.badge}`} role="status">
              <span className="font-label text-label-sm">{statusStyle.label}</span>
            </span>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          aria-label={`Edit goal: ${goal.title}`}
          title="Edit goal"
          onClick={() => onEdit(goal)}
          className="edit-goal-btn flex h-8 w-8 items-center justify-center rounded text-on-surface-variant transition-colors duration-150 hover:bg-surface-container-high hover:text-on-surface"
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
          className="delete-goal-btn flex h-8 w-8 items-center justify-center rounded text-on-surface-variant transition-colors duration-150 hover:bg-error-container hover:text-on-error-container"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            delete
          </span>
        </button>
      </div>
    </article>
  );
}
