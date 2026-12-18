import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import EmptyState from '../components/ui/EmptyState';
import PageHeader from '../components/ui/PageHeader';
import ProgressRing from '../components/ui/ProgressRing';
import Select from '../components/ui/Select';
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
  TILE,
} from '../lib/ui';

function SessionRow({ session }) {
  return (
    <li className={`${TILE} flex items-start justify-between gap-3 p-3.5`}>
      <div className="flex min-w-0 items-start gap-3">
        <span
          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-tertiary/15 text-tertiary"
          aria-hidden="true"
        >
          <span className="material-symbols-outlined text-[17px]">timer</span>
        </span>
        <div className="min-w-0">
          <p className="break-words font-title text-title-md font-semibold text-on-surface">
            {session.label}
          </p>
          <p className="mt-0.5 font-body text-body-sm text-on-surface-variant">
            {session.category} · {formatTimeFromDate(new Date(session.completedAt))}
          </p>
        </div>
      </div>
      <span className="shrink-0 rounded-md border border-tertiary/20 bg-tertiary/10 px-2 py-1 font-mono text-mono-md tabular-nums text-tertiary">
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

  const goalSelectOptions = useMemo(() => {
    const groups = [{ value: '', label: 'No linked goal' }];
    if (goalOptions.todays.length > 0) {
      groups.push({
        label: 'Today',
        options: goalOptions.todays.map((goal) => ({ value: goal.id, label: goal.title })),
      });
    }
    if (goalOptions.others.length > 0) {
      groups.push({
        label: 'Other days',
        options: goalOptions.others.map((goal) => ({
          value: goal.id,
          label: `${goal.title} · ${formatShortDate(goal.date)}`,
        })),
      });
    }
    return groups;
  }, [goalOptions]);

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
      <PageHeader
        eyebrow="Deep work"
        title="Focus Timer"
        description="Protect deep work. Completed sessions log automatically to today’s focus total."
        actions={
          <Link
            to="/timetable"
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-outline-variant bg-surface-container-low px-3.5 py-2 font-label text-label-md font-medium text-primary transition-colors hover:border-primary/35 hover:bg-primary/10"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              calendar_today
            </span>
            Plan around your timetable
          </Link>
        }
      />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        {/* Timer */}
        <section className={`${CARD} relative flex flex-col gap-6 overflow-hidden p-5 sm:p-6 xl:col-span-7`}>
          <div
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary-container/10 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Timer mode"
              className="dt-segmented flex gap-1"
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
                    className={`inline-flex items-center gap-1.5 rounded-[9px] px-3.5 py-2 font-label text-label-lg transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${
                      active
                        ? item.key === 'focus'
                          ? 'dt-segmented-active font-semibold text-primary'
                          : 'dt-segmented-active font-semibold text-tertiary'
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

          <div className="relative flex flex-col items-center gap-6 py-3">
            <div className="relative">
              <span
                className="absolute inset-6 -z-10 rounded-full bg-primary/15 blur-3xl"
                aria-hidden="true"
              />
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
                  className="font-display text-[46px] font-bold leading-none tracking-tight tabular-nums text-on-surface sm:text-[56px]"
                  aria-live="off"
                >
                  {formatTimer(timer.remainingSec)}
                </span>
                <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-outline-variant/80 bg-surface-container-low/70 px-3 py-1 font-label text-label-sm uppercase tracking-[0.14em] text-on-surface-variant">
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    {isFocus ? 'center_focus_strong' : 'coffee'}
                  </span>
                  {isFocus ? 'Focus session' : 'Break time'}
                </span>
              </ProgressRing>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              {timer.running ? (
                <button type="button" onClick={timer.pause} className={`${BTN_PRIMARY} min-w-[132px] py-2.5`}>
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
                  className={`${BTN_PRIMARY} min-w-[132px] py-2.5`}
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

          <div className="relative grid grid-cols-1 gap-5 border-t border-outline-variant/80 pt-5 md:grid-cols-2">
            {/* Duration */}
            <div className="rounded-[14px] border border-outline-variant/70 bg-surface-container-lowest/40 p-4">
              <p className={`${LABEL} text-on-surface-variant`}>Duration</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Timer duration presets">
                {presets.map((minutes) => (
                  <button
                    key={minutes}
                    type="button"
                    disabled={timer.running}
                    aria-pressed={timer.durationMin === minutes}
                    onClick={() => handleDuration(minutes)}
                    className={`rounded-[9px] border px-3 py-1.5 font-mono text-mono-md tabular-nums transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${
                      timer.durationMin === minutes
                        ? 'border-primary/50 bg-primary/15 font-semibold text-primary'
                        : 'border-outline-variant bg-surface-container text-on-surface-variant hover:border-outline hover:text-on-surface'
                    }`}
                  >
                    {minutes}m
                  </button>
                ))}
              </div>
              <div className="mt-3.5 flex items-center gap-2">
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
                  className={`${INPUT} w-24 py-1.5 text-center font-mono tabular-nums`}
                />
                <span className="font-body text-body-sm text-on-surface-variant">minutes</span>
              </div>
            </div>

            {/* Session details */}
            <div className="flex flex-col gap-3.5 rounded-[14px] border border-outline-variant/70 bg-surface-container-lowest/40 p-4">
              <div>
                <label htmlFor="timer-label" className={`${LABEL} text-on-surface-variant`}>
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
                  <label htmlFor="timer-category" className={`${LABEL} text-on-surface-variant`}>
                    Category
                  </label>
                  <Select
                    id="timer-category"
                    disabled={timer.running}
                    value={timer.category}
                    onChange={(value) => timer.updateDetails({ category: value })}
                    options={BLOCK_CATEGORIES.map((category) => ({
                      value: category,
                      label: category,
                    }))}
                  />
                </div>
                <div>
                  <label htmlFor="timer-goal" className={`${LABEL} text-on-surface-variant`}>
                    Link to goal
                  </label>
                  <Select
                    id="timer-goal"
                    disabled={timer.running}
                    value={timer.goalId ?? ''}
                    onChange={(value) => timer.updateDetails({ goalId: value })}
                    options={goalSelectOptions}
                    placeholder="No linked goal"
                  />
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
              <span
                className="dt-icon-tile flex h-10 w-10 items-center justify-center rounded-[12px] bg-tertiary/15 text-tertiary"
                aria-hidden="true"
              >
                <span className="material-symbols-outlined text-[21px]">timelapse</span>
              </span>
            </header>

            <div className="flex items-end justify-between gap-3">
              <span className="font-display text-[34px] font-bold leading-none tracking-tight tabular-nums text-on-surface">
                {formatDuration(metrics.focusMinutes)}
              </span>
              <span className="rounded-full border border-tertiary/25 bg-tertiary/10 px-2.5 py-1 font-mono text-mono-md tabular-nums text-tertiary">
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
              <span className="rounded-full border border-outline-variant bg-surface-container px-2.5 py-1 font-mono text-mono-md tabular-nums text-on-surface-variant">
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
                className="inline-flex w-fit items-center gap-1.5 rounded-lg px-1.5 py-1.5 font-label text-label-md text-on-surface-variant transition-colors hover:bg-surface-container hover:text-primary"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  add_circle
                </span>
                Log “{formatDuration(timer.durationMin)}” without the countdown
              </button>
            ) : null}
          </section>

          {/* Tip */}
          <section className="relative flex items-start gap-3 overflow-hidden rounded-lg border border-secondary/25 bg-gradient-to-br from-secondary/[0.12] via-surface-container-low to-surface-container-low p-4">
            <span
              className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-secondary/15 text-secondary"
              aria-hidden="true"
            >
              <span className="material-symbols-outlined text-[18px]">lightbulb</span>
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
