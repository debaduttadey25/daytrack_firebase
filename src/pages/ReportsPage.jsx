import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import EmptyState from '../components/ui/EmptyState';
import PageHeader from '../components/ui/PageHeader';
import ProgressRing from '../components/ui/ProgressRing';
import { useAppData } from '../context/data-context';
import {
  clamp,
  formatDuration,
  formatFullDate,
  formatTime12,
  formatTimeFromDate,
} from '../lib/dateUtils';
import {
  buildInsights,
  getBlockActual,
  getBlockEndTime,
  getReflection,
  getScoreBand,
} from '../lib/metrics';
import {
  BADGE_BASE,
  BLOCK_STATUS_STYLES,
  BTN_PRIMARY,
  CARD,
  INPUT,
  LABEL,
  TILE,
  TONE_BUBBLE,
  TONE_TEXT,
} from '../lib/ui';

const RING_COLORS = {
  primary: 'var(--dt-primary-container)',
  secondary: 'var(--dt-secondary-container)',
  tertiary: 'var(--dt-tertiary)',
  warning: 'var(--dt-warning)',
  error: 'var(--dt-error)',
};

const ACTUAL_BARS = {
  completed: 'bg-tertiary',
  'in-progress': 'bg-secondary',
  missed: 'bg-error',
  upcoming: 'bg-on-surface-variant/35',
};

function StatTile({ icon, tone, label, value, hint }) {
  return (
    <div className={`${TILE} flex items-start gap-3 p-4 transition-colors duration-150 hover:border-primary/30`}>
      <span
        className={`dt-icon-tile mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${
          TONE_BUBBLE[tone] || TONE_BUBBLE.primary
        }`}
        aria-hidden="true"
      >
        <span className="material-symbols-outlined text-[19px]">{icon}</span>
      </span>
      <div className="min-w-0">
        <p className="font-label text-label-md text-on-surface-variant">{label}</p>
        <p className="mt-1 break-words font-headline text-title-lg tabular-nums text-on-surface">
          {value}
        </p>
        <p className="mt-0.5 font-body text-body-sm tabular-nums text-on-surface-variant">{hint}</p>
      </div>
    </div>
  );
}

function ReflectionForm({ dateKey, initial, onSave }) {
  const [values, setValues] = useState({
    accomplish: initial.accomplish || '',
    prevent: initial.prevent || '',
    improve: initial.improve || '',
  });

  const fields = [
    {
      name: 'accomplish',
      icon: 'emoji_events',
      tone: 'tertiary',
      label: 'What did you accomplish today?',
      placeholder: 'Ship the telemetry endpoint, finish 3 DP problems, protect your evening...',
    },
    {
      name: 'prevent',
      icon: 'block',
      tone: 'warning',
      label: 'What prevented you from completing tasks?',
      placeholder: 'An unplanned meeting ate into deep work, notifications pulled focus...',
    },
    {
      name: 'improve',
      icon: 'trending_up',
      tone: 'primary',
      label: 'What will you improve tomorrow?',
      placeholder: 'Block a 30-minute buffer before the evening routine...',
    },
  ];

  const setField = (name, value) => {
    setValues((previous) => ({ ...previous, [name]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onSave(dateKey, values);
    toast.success('Daily reflection saved');
  };

  const updatedAt = initial.updatedAt ? new Date(initial.updatedAt) : null;
  const savedLabel =
    updatedAt && !Number.isNaN(updatedAt.getTime())
      ? `Last saved at ${formatTimeFromDate(updatedAt)}`
      : 'Not saved yet — a short reflection sharpens tomorrow’s plan.';

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {fields.map((field) => {
          const value = values[field.name];
          const fieldId = `reflection-${field.name}`;
          return (
            <div
              key={field.name}
              className="flex flex-col rounded-[14px] border border-outline-variant/70 bg-surface-container-lowest/40 p-4"
            >
              <label htmlFor={fieldId} className={`${LABEL} flex items-start gap-2 pr-2`}>
                <span
                  className={`material-symbols-outlined mt-px text-[18px] ${
                    TONE_TEXT[field.tone] || TONE_TEXT.primary
                  }`}
                  aria-hidden="true"
                >
                  {field.icon}
                </span>
                <span>{field.label}</span>
              </label>
              <textarea
                id={fieldId}
                rows={4}
                maxLength={2000}
                placeholder={field.placeholder}
                value={value}
                onChange={(event) => setField(field.name, event.target.value)}
                className={`${INPUT} min-h-[118px] resize-y leading-5`}
              />
              <span className="mt-1.5 text-right font-mono text-[10px] tabular-nums text-on-surface-variant">
                {value.length} / 2000
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant/80 pt-4">
        <p className="flex items-center gap-1.5 font-body text-body-sm text-on-surface-variant" role="status">
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            {updatedAt ? 'cloud_done' : 'edit_note'}
          </span>
          {savedLabel}
        </p>
        <button type="submit" className={BTN_PRIMARY}>
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            save
          </span>
          Save Reflection
        </button>
      </div>
    </form>
  );
}

export default function ReportsPage() {
  const { data, todayKey, today, metrics, saveReflection, generateReport } = useAppData();

  const [refreshing, setRefreshing] = useState(false);

  const band = getScoreBand(metrics.score);
  const savedReport =
    data.meta?.lastReport && data.meta.lastReport.dateKey === todayKey
      ? data.meta.lastReport
      : null;
  const generatedAt = savedReport?.generatedAt ? new Date(savedReport.generatedAt) : null;
  const hasGeneratedAt = generatedAt && !Number.isNaN(generatedAt.getTime());
  const insights = useMemo(() => buildInsights(metrics), [metrics]);
  const reflection = useMemo(() => getReflection(data, todayKey), [data, todayKey]);

  const scoreDelta = metrics.scoreDelta;
  const deltaLabel =
    scoreDelta === null
      ? 'No baseline from yesterday yet'
      : `${scoreDelta >= 0 ? '+' : ''}${scoreDelta} points vs yesterday`;

  const blocks = metrics.blocks;
  const maxPlanned = Math.max(1, ...blocks.map((block) => Number(block.durationMin) || 0));

  const handleGenerate = () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      generateReport();
      toast.success('Report snapshot saved to Cloud Firestore');
    } catch (error) {
      toast.error(error?.message || 'Could not save the report snapshot.');
    } finally {
      window.setTimeout(() => setRefreshing(false), 450);
    }
  };

  return (
    <div className="dt-fade-in flex flex-col gap-6">
      <PageHeader
        eyebrow="Daily review"
        title="Daily Performance Report"
        description={`${formatFullDate(today)} · A clear-eyed look at how today actually went.`}
        actions={
          <>
            <span className="hidden font-body text-body-sm tabular-nums text-on-surface-variant xl:inline">
              {hasGeneratedAt
                ? `Saved at ${formatTimeFromDate(generatedAt)} · snapshot ${savedReport.score}%`
                : 'No saved snapshot for today yet'}
            </span>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={refreshing}
              className={BTN_PRIMARY}
            >
              <span
                className={`material-symbols-outlined text-[18px] ${refreshing ? 'dt-spin' : ''}`}
                aria-hidden="true"
              >
                {refreshing ? 'progress_activity' : 'autorenew'}
              </span>
              {refreshing ? 'Refreshing…' : 'Generate Report'}
            </button>
          </>
        }
      />

      {/* Score + stats */}
      <div className="grid grid-cols-1 items-stretch gap-6 xl:grid-cols-12">
        <section
          aria-label="Productivity score"
          className={`${CARD} relative flex flex-col items-center justify-between gap-5 overflow-hidden p-5 xl:col-span-4`}
        >
          <div
            className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-primary-container/10 blur-3xl"
            aria-hidden="true"
          />
          <header className="relative flex w-full items-center justify-between gap-2">
            <h3 className="font-headline text-title-lg text-on-surface">Productivity Score</h3>
            <span className="rounded-full border border-outline-variant bg-surface-container px-2.5 py-1 font-label text-label-sm text-on-surface-variant">
              Weighted
            </span>
          </header>

          <ProgressRing
            value={metrics.score}
            className="relative h-48 w-48"
            stroke={11}
            color={RING_COLORS[band.tone] || RING_COLORS.primary}
            label={`Productivity score ${metrics.score} out of 100: ${band.label}`}
          >
            <span className="font-display text-[38px] font-bold leading-none tracking-tight tabular-nums text-on-surface">
              {metrics.score}%
            </span>
            <span className="mt-2 font-label text-label-sm uppercase tracking-[0.16em] text-on-surface-variant">
              today
            </span>
          </ProgressRing>

          <div className="relative flex w-full flex-col items-center gap-2 text-center">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-label text-label-md ${
                TONE_BUBBLE[band.tone] || TONE_BUBBLE.primary
              }`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {band.icon}
              </span>
              {band.label}
            </span>
            <p
              className={`font-body text-body-sm tabular-nums ${
                scoreDelta === null
                  ? 'text-on-surface-variant'
                  : scoreDelta >= 0
                    ? 'text-tertiary'
                    : 'text-warning'
              }`}
            >
              {deltaLabel}
            </p>
          </div>
        </section>

        <section aria-label="Day at a glance" className={`${CARD} flex flex-col gap-4 p-5 xl:col-span-8`}>
          <header>
            <h3 className="font-headline text-title-lg text-on-surface">Day at a Glance</h3>
            <p className="font-body text-body-sm text-on-surface-variant">
              Six signals that feed your score and tell the story behind it.
            </p>
          </header>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <StatTile
              icon="flag"
              tone="primary"
              label="Goals Completed"
              value={`${metrics.completedGoals} / ${metrics.totalGoals}`}
              hint={`${metrics.completionRate}% completion rate`}
            />
            <StatTile
              icon="timelapse"
              tone="tertiary"
              label="Focus Time"
              value={formatDuration(metrics.focusMinutes)}
              hint={
                metrics.focusTargetMin > 0
                  ? `${metrics.focusRate}% of ${formatDuration(metrics.focusTargetMin)} target`
                  : 'No daily target set'
              }
            />
            <StatTile
              icon="speed"
              tone="secondary"
              label="Time Utilization"
              value={metrics.plannedMinutes > 0 ? `${metrics.utilization}%` : '—'}
              hint={
                metrics.plannedMinutes > 0
                  ? `${formatDuration(metrics.productiveMinutes)} of ${formatDuration(
                      metrics.plannedMinutes,
                    )} planned`
                  : 'No attempted blocks yet'
              }
            />
            <StatTile
              icon="event_available"
              tone="primary"
              label="Schedule Adherence"
              value={`${metrics.scheduleAdherence}%`}
              hint={`${metrics.completedBlockCount} completed · ${metrics.inProgressBlockCount} in progress · ${metrics.missedBlockCount} missed`}
            />
            <StatTile
              icon="checklist"
              tone="tertiary"
              label="Blocks Completed"
              value={`${metrics.completedBlockCount} / ${metrics.totalBlocks}`}
              hint={`${metrics.upcomingBlockCount} still ahead today`}
            />
            <StatTile
              icon="pending_actions"
              tone={metrics.pendingGoals > 0 ? 'warning' : 'tertiary'}
              label="Open Goals"
              value={metrics.pendingGoals}
              hint={
                metrics.totalGoals === 0
                  ? 'No goals set for today'
                  : metrics.pendingGoals > 0
                    ? 'Still waiting to be closed out'
                    : 'Every goal is complete'
              }
            />
          </div>
        </section>
      </div>

      {/* Insights + planned vs actual */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        <section aria-label="Daily insights" className={`${CARD} flex flex-col gap-4 p-5 xl:col-span-6`}>
          <header className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-headline text-title-lg text-on-surface">Daily Insights</h3>
              <p className="font-body text-body-sm text-on-surface-variant">
                Generated from your goals, blocks, and focus sessions
              </p>
            </div>
            <span
              className="dt-icon-tile flex h-10 w-10 items-center justify-center rounded-[12px] bg-secondary/15 text-secondary"
              aria-hidden="true"
            >
              <span className="material-symbols-outlined text-[21px]">auto_awesome</span>
            </span>
          </header>

          <ul className="flex flex-col gap-2.5">
            {insights.map((insight, index) => (
              <li
                key={`${insight.icon}-${index}`}
                className={`${TILE} flex items-start gap-3 p-3.5`}
              >
                <span
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                    TONE_BUBBLE[insight.tone] || TONE_BUBBLE.primary
                  }`}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined text-[16px]">{insight.icon}</span>
                </span>
                <p className="font-body text-body-md text-on-surface-variant">{insight.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-label="Planned versus actual time"
          className={`${CARD} flex flex-col gap-4 p-5 xl:col-span-6`}
        >
          <header className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-headline text-title-lg text-on-surface">Planned vs Actual</h3>
              <p className="font-body text-body-sm text-on-surface-variant">
                How closely did time spent match your time blocks?
              </p>
            </div>
            <span
              className="dt-icon-tile flex h-10 w-10 items-center justify-center rounded-[12px] bg-primary/15 text-primary"
              aria-hidden="true"
            >
              <span className="material-symbols-outlined text-[21px]">compare_arrows</span>
            </span>
          </header>

          {blocks.length === 0 ? (
            <EmptyState
              compact
              icon="calendar_today"
              title="No time blocks to compare"
              description="Add blocks in the Daily Timetable to see planned versus actual time here."
            />
          ) : (
            <ul className="flex max-h-[26rem] flex-col gap-3 overflow-y-auto pr-1">
              {blocks.map((block) => {
                const style = BLOCK_STATUS_STYLES[block.status] || BLOCK_STATUS_STYLES.upcoming;
                const actual = getBlockActual(block);
                const plannedPct = clamp(
                  (Number(block.durationMin) / maxPlanned) * 100,
                  0,
                  100,
                );
                const actualPct = clamp((actual / maxPlanned) * 100, 0, 100);
                const showActual = block.status !== 'upcoming';

                return (
                  <li key={block.id} className={`${TILE} p-4`}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="break-words font-title text-title-md font-semibold text-on-surface">
                          {block.title}
                        </p>
                        <p className="mt-0.5 font-body text-body-sm tabular-nums text-on-surface-variant">
                          {formatTime12(block.startTime)} – {formatTime12(getBlockEndTime(block))} ·{' '}
                          {block.category}
                        </p>
                      </div>
                      <span className={`${BADGE_BASE} ${style.badge}`}>{style.label}</span>
                    </div>

                    <div className="mt-3.5 flex flex-col gap-2.5">
                      <div className="flex items-center gap-2.5">
                        <span className="w-12 shrink-0 font-label text-label-sm text-on-surface-variant">
                          Plan
                        </span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-container-highest">
                          <div
                            className="h-full rounded-full bg-primary/45"
                            style={{ width: `${plannedPct}%` }}
                          />
                        </div>
                        <span className="w-16 shrink-0 text-right font-mono text-mono-md tabular-nums text-on-surface-variant">
                          {formatDuration(block.durationMin)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="w-12 shrink-0 font-label text-label-sm text-on-surface-variant">
                          Actual
                        </span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-container-highest">
                          {showActual && actualPct > 0 ? (
                            <div
                              className={`h-full rounded-full ${ACTUAL_BARS[block.status] || ACTUAL_BARS.upcoming}`}
                              style={{ width: `${actualPct}%` }}
                            />
                          ) : null}
                        </div>
                        <span className="w-16 shrink-0 text-right font-mono text-mono-md tabular-nums text-on-surface">
                          {showActual ? formatDuration(actual) : '—'}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Reflection */}
      <section aria-label="Daily reflection" className={`${CARD} flex flex-col gap-5 p-5`}>
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-headline text-title-lg text-on-surface">Daily Reflection</h3>
            <p className="font-body text-body-sm text-on-surface-variant">
              Close the loop on today so tomorrow starts sharper.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container px-2.5 py-1 font-label text-label-sm text-on-surface-variant">
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              history_edu
            </span>
            Synced to your account
          </span>
        </header>

        <ReflectionForm
          key={todayKey}
          dateKey={todayKey}
          initial={reflection}
          onSave={saveReflection}
        />
      </section>
    </div>
  );
}
