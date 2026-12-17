import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import EmptyState from '../components/ui/EmptyState';
import ProgressRing from '../components/ui/ProgressRing';
import { useAppData } from '../context/data-context';
import { useTimer } from '../context/timer-context';
import {
  BLOCK_CATEGORIES,
  DEFAULT_SETTINGS,
  TIMER_PRESETS,
} from '../lib/constants';
import {
  clamp,
  formatDuration,
  formatShortDate,
  formatTimeFromDate,
  formatTimer,
} from '../lib/dateUtils';
import { getTodayFocusSessions } from '../lib/metrics';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD,
  INPUT,
  LABEL,
} from '../lib/ui';

function SessionRow({ session }) {
  return (
    <li className="flex items-start justify-between gap-3 rounded border border-outline-variant bg-surface-container p-3">
      <div className="flex min-w-0 items-start gap-2.5">
        <span
          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-tertiary/15 text-tertiary"
          aria-hidden="true"
        >
          <span className="material-symbols-outlined text-[16px]">timer</span>
        </span>
        <div className="min-w-0">
          <p className="break-words font-title text-title-md text-on-surface">{session.label}</p>
          <p className="mt-0.5 font-body text-body-sm text-on-surface-variant">
            {session.category} · {formatTimeFromDate(new Date(session.completedAt))}
          </p>
        </div>
      </div>
      <span className="shrink-0 font-mono text-mono-md tabular-nums text-tertiary">
        {formatDuration(session.minutes)}
      </span>
    </li>
  );
}

export default function FocusPage() {
  const { data, todayKey, metrics, addFocusSession } = useAppData();
  const timer = useTimer();

  const settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };
  const focusTarget = Number(metrics.focusTargetMin) || Number(settings.dailyFocusTargetMin) || 0;
  const focusRate = clamp(metrics.focusRate, 0, 100);
  const remainingToTarget = Math.max(0, focusTarget - metrics.focusMinutes);

  const todaySessions = useMemo(
    () => getTodayFocusSessions(data, todayKey),
    [data, todayKey],
  );

  const goalOptions = useMemo(() => {
    const todays = data.goals.filter((goal) => goal.date === todayKey);
    const others = data.goals.filter((goal) => goal.date !== todayKey);
    return { todays, others };
  }, [data.goals, todayKey]);

  const isFocus = timer.mode === 'focus';
  const ringColor = isFocus ? 'var(--dt-primary-container)' : 'var(--dt-tertiary)';
  const presets = TIMER_PRESETS[timer.mode] || TIMER_PRESETS.focus;

  const handleModeChange = (nextMode) => {
    if (timer.running || nextMode === timer.mode) return;
    timer.setMode(nextMode);
  };

  const handleDuration = (minutes) => {
    if (timer.running) return;
    timer.setDuration(minutes);
  };

  const handleLogManually = () => {
    // Only enabled as a graceful fallback if the timer is configured in focus mode.
    if (!isFocus || timer.running) return;
    addFocusSession({
      minutes: timer.durationMin,
      label: timer.label || 'Focus session',
      category: timer.category,
      goalId: timer.goalId || null,
    });
    timer.reset();
    toast.success(`Logged ${formatDuration(timer.durationMin)} focus session`);
  };

  return (
    <div className="dt-fade-in flex flex-col gap-6">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-headline-md text-on-surface">Focus Timer</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            Protect deep work. Completed sessions log automatically to today’s focus total.
          </p>
        </div>
        <Link
          to="/timetable"
          className="inline-flex items-center gap-1.5 font-label text-label-lg text-primary hover:underline"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            calendar_today
          </span>
          Plan around your timetable
        </Link>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        {/* Timer */}
        <section className={`${CARD} flex flex-col gap-6 p-5 sm:p-6 xl:col-span-7`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Timer mode"
              className="flex gap-1 rounded border border-outline-variant bg-surface-container p-1"
            >
              {[
                { key: 'focus', label: 'Focus', icon: 'center_focus_strong' },
                { key: 'break', label: 'Break', icon: 'coffee' },
              ].map((item) => {
                const active = timer.mode === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    disabled={timer.running && !active}
                    onClick={() => handleModeChange(item.key)}
                    className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-label text-label-lg transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${
                      active
                        ? item.key === 'focus'
                          ? 'bg-primary/15 font-semibold text-primary'
                          : 'bg-tertiary/15 font-semibold text-tertiary'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      {item.icon}
                    </span>
                    {item.label}
                  </button>
                );
              })}
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-label text-label-sm ${
                timer.running
                  ? 'border-tertiary/30 bg-tertiary/10 text-tertiary'
                  : 'border-outline-variant bg-surface-container text-on-surface-variant'
              }`}
              role="status"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  timer.running ? 'dt-pulse-dot bg-tertiary' : 'bg-on-surface-variant/50'
                }`}
                aria-hidden="true"
              />
              {timer.running ? 'In session' : timer.remainingSec === 0 ? 'Session complete' : 'Ready'}
            </span>
          </div>

          <div className="flex flex-col items-center gap-5 py-2">
            <ProgressRing
              value={timer.progress}
              className="h-56 w-56 sm:h-64 sm:w-64"
              color={ringColor}
              stroke={10}
              label={`${Math.round(timer.progress)}% of ${timer.durationMin} minute ${
                isFocus ? 'focus' : 'break'
              } session elapsed`}
            >
              <span
                className="font-display text-[44px] leading-none tabular-nums text-on-surface sm:text-[52px]"
                aria-live="off"
              >
                {formatTimer(timer.remainingSec)}
              </span>
              <span className="mt-2 inline-flex items-center gap-1 font-label text-label-md uppercase tracking-wider text-on-surface-variant">
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  {isFocus ? 'center_focus_strong' : 'coffee'}
                </span>
                {isFocus ? 'Focus session' : 'Break time'}
              </span>
            </ProgressRing>

            <div className="flex flex-wrap items-center justify-center gap-3">
              {timer.running ? (
                <button type="button" onClick={timer.pause} className={BTN_PRIMARY}>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    pause
                  </span>
                  Pause
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    timer.start();
                    toast.success(isFocus ? 'Focus session started' : 'Break started');
                  }}
                  className={BTN_PRIMARY}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    play_arrow
                  </span>
                  {timer.remainingSec === 0 || timer.remainingSec < timer.totalSec
                    ? 'Resume'
                    : isFocus
                      ? 'Start Focus'
                      : 'Start Break'}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  timer.reset();
                  toast('Timer reset', { icon: 'restart_alt' });
                }}
                disabled={!timer.running && timer.remainingSec === timer.totalSec}
                className={BTN_SECONDARY}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  restart_alt
                </span>
                Reset
              </button>
            </div>

            {timer.remainingSec === 0 ? (
              <p className="flex items-center gap-1.5 font-body text-body-sm text-tertiary" role="status">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  check_circle
                </span>
                {isFocus
                  ? 'Session logged. Reset or adjust the duration to go again.'
                  : 'Break complete. Switch back to Focus when you are ready.'}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-5 border-t border-outline-variant pt-5 md:grid-cols-2">
            {/* Duration */}
            <div>
              <p className={LABEL}>Duration</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Timer duration presets">
                {presets.map((minutes) => (
                  <button
                    key={minutes}
                    type="button"
                    disabled={timer.running}
                    aria-pressed={timer.durationMin === minutes}
                    onClick={() => handleDuration(minutes)}
                    className={`rounded border px-3 py-1.5 font-mono text-mono-md tabular-nums transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${
                      timer.durationMin === minutes
                        ? 'border-primary/50 bg-primary/15 font-semibold text-primary'
                        : 'border-outline-variant bg-surface-container text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {minutes}m
                  </button>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-2">
                <label htmlFor="timer-custom" className="font-body text-body-sm text-on-surface-variant">
                  Custom
                </label>
                <input
                  id="timer-custom"
                  type="number"
                  min={1}
                  max={180}
                  step={1}
                  disabled={timer.running}
                  value={timer.durationMin}
                  onChange={(event) => {
                    const next = Number(event.target.value);
                    if (Number.isFinite(next) && next >= 1 && next <= 180) handleDuration(next);
                  }}
                  className={`${INPUT} w-24 py-1.5 font-mono tabular-nums`}
                />
                <span className="font-body text-body-sm text-on-surface-variant">minutes</span>
              </div>
            </div>

            {/* Session details */}
            <div className="flex flex-col gap-3">
              <div>
                <label htmlFor="timer-label" className={LABEL}>
                  Session label
                </label>
                <input
                  id="timer-label"
                  type="text"
                  maxLength={120}
                  disabled={timer.running}
                  placeholder="What are you focusing on?"
                  value={timer.label}
                  onChange={(event) => timer.updateDetails({ label: event.target.value })}
                  className={`${INPUT} disabled:opacity-60`}
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="timer-category" className={LABEL}>
                    Category
                  </label>
                  <select
                    id="timer-category"
                    disabled={timer.running}
                    value={timer.category}
                    onChange={(event) => timer.updateDetails({ category: event.target.value })}
                    className={`${INPUT} disabled:opacity-60`}
                  >
                    {BLOCK_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="timer-goal" className={LABEL}>
                    Link to goal
                  </label>
                  <select
                    id="timer-goal"
                    disabled={timer.running}
                    value={timer.goalId}
                    onChange={(event) => timer.updateDetails({ goalId: event.target.value })}
                    className={`${INPUT} disabled:opacity-60`}
                  >
                    <option value="">No linked goal</option>
                    {goalOptions.todays.length > 0 ? (
                      <optgroup label="Today">
                        {goalOptions.todays.map((goal) => (
                          <option key={goal.id} value={goal.id}>
                            {goal.title}
                          </option>
                        ))}
                      </optgroup>
                    ) : null}
                    {goalOptions.others.length > 0 ? (
                      <optgroup label="Other days">
                        {goalOptions.others.map((goal) => (
                          <option key={goal.id} value={goal.id}>
                            {goal.title} · {formatShortDate(goal.date)}
                          </option>
                        ))}
                      </optgroup>
                    ) : null}
                  </select>
                </div>
              </div>
              <p className="font-body text-body-sm text-on-surface-variant">
                {isFocus
                  ? 'When the countdown finishes, the session is added to today’s focus total.'
                  : 'Breaks are not added to your focus total, but they still count toward a healthier day.'}
              </p>
            </div>
          </div>
        </section>

        {/* Right column */}
        <div className="flex flex-col gap-6 xl:col-span-5">
          {/* Today's focus goal */}
          <section className={`${CARD} flex flex-col gap-4 p-5`}>
            <header className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-headline text-title-lg text-on-surface">Today’s Focus</h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Daily target {formatDuration(focusTarget)}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded bg-tertiary/15 text-tertiary" aria-hidden="true">
                <span className="material-symbols-outlined text-[20px]">timelapse</span>
              </span>
            </header>

            <div className="flex items-end justify-between gap-3">
              <span className="font-headline text-headline-lg tabular-nums text-on-surface">
                {formatDuration(metrics.focusMinutes)}
              </span>
              <span className="font-mono text-mono-md tabular-nums text-tertiary">
                {metrics.focusRate}% of target
              </span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-surface-container-highest"
              role="progressbar"
              aria-label="Focus time progress toward daily target"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={focusRate}
            >
              <div
                className="h-full rounded-full bg-tertiary transition-[width] duration-500"
                style={{ width: `${focusRate}%` }}
              />
            </div>
            <p className="font-body text-body-sm tabular-nums text-on-surface-variant">
              {remainingToTarget > 0
                ? `${formatDuration(remainingToTarget)} to go · ${todaySessions.length} ${
                    todaySessions.length === 1 ? 'session' : 'sessions'
                  } logged today`
                : todaySessions.length > 0
                  ? `Target reached with ${todaySessions.length} ${
                      todaySessions.length === 1 ? 'session' : 'sessions'
                    } logged today`
                  : 'Start a focus session to move toward your target'}
            </p>
          </section>

          {/* Sessions */}
          <section className={`${CARD} flex flex-col gap-4 p-5`}>
            <header className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-title-lg text-on-surface">Today’s Sessions</h2>
              <span className="font-mono text-mono-md tabular-nums text-on-surface-variant">
                {todaySessions.length} {todaySessions.length === 1 ? 'session' : 'sessions'}
              </span>
            </header>

            {todaySessions.length === 0 ? (
              <EmptyState
                compact
                icon="timer"
                title="No focus sessions yet"
                description="Set a duration, press Start Focus, and your first logged session will appear here."
              />
            ) : (
              <ul className="flex max-h-[22rem] flex-col gap-2 overflow-y-auto pr-1">
                {todaySessions.map((session) => (
                  <SessionRow key={session.id} session={session} />
                ))}
              </ul>
            )}

            {isFocus && !timer.running && timer.remainingSec === timer.totalSec ? (
              <button
                type="button"
                onClick={handleLogManually}
                className="inline-flex w-fit items-center gap-1.5 rounded px-1 py-1 font-label text-label-md text-on-surface-variant transition-colors hover:text-primary"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  add_circle
                </span>
                Log “{formatDuration(timer.durationMin)}” without the countdown
              </button>
            ) : null}
          </section>

          {/* Tip */}
          <section className={`${CARD} flex items-start gap-3 p-4`}>
            <span className="material-symbols-outlined mt-0.5 text-[20px] text-secondary" aria-hidden="true">
              lightbulb
            </span>
            <p className="font-body text-body-sm text-on-surface-variant">
              Try linking a session to one of today’s goals. It keeps the timer honest and turns
              focus minutes into progress you can see in your Daily Report.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
