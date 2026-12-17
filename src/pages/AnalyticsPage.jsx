import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import EmptyState from '../components/ui/EmptyState';
import { useAppData } from '../context/data-context';
import { clamp, formatDuration } from '../lib/dateUtils';
import {
  getAnalyticsSummary,
  getCategoryBreakdown,
} from '../lib/metrics';
import { CARD, TONE_BUBBLE, TONE_TEXT } from '../lib/ui';

const RANGES = [
  { days: 7, label: '7 days' },
  { days: 14, label: '14 days' },
  { days: 30, label: '30 days' },
];

const CATEGORY_COLORS = [
  'var(--dt-primary-container)',
  'var(--dt-secondary-container)',
  'var(--dt-tertiary)',
  'var(--dt-warning)',
  'var(--dt-error)',
  '#38bdf8',
  '#a78bfa',
  '#f472b6',
];

const TOOLTIP_STYLE = {
  backgroundColor: 'var(--dt-surface-container-high)',
  border: '1px solid var(--dt-outline-variant)',
  borderRadius: 12,
  color: 'var(--dt-on-surface)',
  fontSize: 12,
  boxShadow: '0 12px 30px rgba(0, 0, 0, 0.35)',
};

const TOOLTIP_LABEL_STYLE = {
  color: 'var(--dt-on-surface)',
  fontWeight: 600,
  marginBottom: 4,
};

const AXIS_TICK = { fill: 'var(--dt-on-surface-variant)', fontSize: 11 };

function KpiTile({ icon, tone, label, value, hint }) {
  return (
    <article className={`${CARD} flex flex-col gap-2 p-4`}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-label text-label-md text-on-surface-variant">{label}</span>
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded ${
            TONE_BUBBLE[tone] || TONE_BUBBLE.primary
          }`}
          aria-hidden="true"
        >
          <span className="material-symbols-outlined text-[18px]">{icon}</span>
        </span>
      </div>
      <p className="font-headline text-headline-md tabular-nums text-on-surface">{value}</p>
      <p className="font-body text-body-sm tabular-nums text-on-surface-variant">{hint}</p>
    </article>
  );
}

function ChartCard({ title, subtitle, badge, children, className = '' }) {
  return (
    <section className={`${CARD} flex flex-col gap-4 p-5 ${className}`}>
      <header className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-headline text-title-lg text-on-surface">{title}</h3>
          <p className="mt-0.5 font-body text-body-sm text-on-surface-variant">{subtitle}</p>
        </div>
        {badge}
      </header>
      {children}
    </section>
  );
}

export default function AnalyticsPage() {
  const { data, todayKey, metrics } = useAppData();
  const [rangeDays, setRangeDays] = useState(7);

  const summary = useMemo(
    () => getAnalyticsSummary(data, todayKey, metrics, rangeDays),
    [data, todayKey, metrics, rangeDays],
  );

  const categoryData = useMemo(() => getCategoryBreakdown(data, todayKey), [data, todayKey]);
  const categoryTotal = categoryData.reduce((sum, item) => sum + item.minutes, 0);
  const focusTarget = Number(metrics.focusTargetMin) || 0;
  const maxFocusMinutes = Math.max(
    focusTarget,
    ...summary.series.map((day) => day.focusMinutes),
    1,
  );
  const focusTickStepHours = maxFocusMinutes <= 360 ? 1 : maxFocusMinutes <= 720 ? 2 : 4;
  const focusMaxHours =
    Math.ceil(Math.max(maxFocusMinutes, 60) / 60 / focusTickStepHours) * focusTickStepHours;
  const focusTicks = [];
  for (let hours = 0; hours <= focusMaxHours; hours += focusTickStepHours) {
    focusTicks.push(hours * 60);
  }

  const chartSeries = useMemo(
    () =>
      summary.series.map((day) => ({
        shortDate: day.shortDate,
        dayLabel: day.dayLabel,
        score: day.score,
        completionRate: day.completionRate,
        focusMinutes: day.focusMinutes,
        productiveHours: day.productiveHours,
        isToday: day.isToday,
      })),
    [summary.series],
  );

  const tableRows = useMemo(() => [...summary.series].reverse(), [summary.series]);
  const rangeLabel = RANGES.find((range) => range.days === rangeDays)?.label || `${rangeDays} days`;

  return (
    <div className="dt-fade-in flex flex-col gap-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-headline text-headline-md text-on-surface">Analytics</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            Trends across the last {rangeLabel}. Spot what is working and protect it.
          </p>
        </div>
        <div
          role="tablist"
          aria-label="Analytics date range"
          className="flex gap-1 rounded border border-outline-variant bg-surface-container p-1"
        >
          {RANGES.map((range) => {
            const active = rangeDays === range.days;
            return (
              <button
                key={range.days}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setRangeDays(range.days)}
                className={`rounded px-3 py-1.5 font-label text-label-md transition-colors duration-150 ${
                  active
                    ? 'bg-surface-container-high font-semibold text-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {range.label}
              </button>
            );
          })}
        </div>
      </section>

      {!summary.hasData ? (
        <div
          role="status"
          className={`${CARD} flex items-start gap-3 p-4`}
        >
          <span
            className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded bg-primary/15 text-primary"
            aria-hidden="true"
          >
            <span className="material-symbols-outlined text-[18px]">insights</span>
          </span>
          <p className="font-body text-body-sm text-on-surface-variant">
            No tracked activity yet in the last {rangeLabel}. Add goals, time blocks, or focus
            sessions and this page will update automatically from your Cloud Firestore workspace.
          </p>
        </div>
      ) : null}

      {/* KPI row */}
      <section
        aria-label="Analytics summary"
        className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6"
      >
        <KpiTile
          icon="insights"
          tone="primary"
          label="Avg Score"
          value={`${summary.avgScore}%`}
          hint={`Across ${rangeLabel}`}
        />
        <KpiTile
          icon="flag"
          tone="secondary"
          label="Avg Completion"
          value={`${summary.avgCompletion}%`}
          hint="Goals finished per day"
        />
        <KpiTile
          icon="timelapse"
          tone="tertiary"
          label="Total Focus"
          value={formatDuration(summary.totalFocusMinutes)}
          hint={
            summary.series.length > 0
              ? `${formatDuration(
                  Math.round(summary.totalFocusMinutes / summary.series.length),
                )} daily average`
              : 'No sessions yet'
          }
        />
        <KpiTile
          icon="schedule"
          tone="primary"
          label="Productive Time"
          value={formatDuration(summary.totalProductiveMinutes)}
          hint="Logged on attempted blocks"
        />
        <KpiTile
          icon="emoji_events"
          tone="tertiary"
          label="Best Day"
          value={summary.bestDay ? `${summary.bestDay.score}%` : '—'}
          hint={
            summary.bestDay
              ? `${summary.bestDay.dayLabel} · ${summary.bestDay.shortDate} · ${summary.bestDay.completionRate}% goals`
              : 'No data in range'
          }
        />
        <KpiTile
          icon="local_fire_department"
          tone="warning"
          label="Current Streak"
          value={`${summary.streak} ${summary.streak === 1 ? 'day' : 'days'}`}
          hint="Days at 70%+ goal completion"
        />
      </section>

      {/* Charts */}
      <div className="grid grid-cols-1 items-stretch gap-6 xl:grid-cols-12">
        <ChartCard
          title="Productivity Trend"
          subtitle="Daily score and goal completion rate over time"
          className="xl:col-span-7"
          badge={
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container px-2.5 py-1 font-label text-label-sm text-on-surface-variant">
              <span className="h-2 w-2 rounded-full bg-primary-container" aria-hidden="true" />
              Score
              <span className="ml-1 h-2 w-2 rounded-full bg-tertiary" aria-hidden="true" />
              Completion
            </span>
          }
        >
          <div
            className="h-72 w-full"
            role="img"
            aria-label={`Area chart showing productivity score and goal completion rate for the last ${rangeLabel}`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartSeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="dtScoreFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--dt-primary-container)" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="var(--dt-primary-container)" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="dtCompletionFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--dt-tertiary)" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="var(--dt-tertiary)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke="var(--dt-outline-variant)"
                  strokeDasharray="3 3"
                />
                <XAxis
                  dataKey="shortDate"
                  tick={AXIS_TICK}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={16}
                  tickMargin={8}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={AXIS_TICK}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value) => `${value}%`}
                  width={48}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  labelStyle={TOOLTIP_LABEL_STYLE}
                  itemStyle={{ color: 'var(--dt-on-surface)' }}
                  cursor={{ stroke: 'var(--dt-outline)', strokeDasharray: '3 3' }}
                  formatter={(value, name) => [
                    `${value}%`,
                    name === 'score' ? 'Productivity score' : 'Goal completion',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="completionRate"
                  name="completionRate"
                  stroke="var(--dt-tertiary)"
                  strokeWidth={2}
                  fill="url(#dtCompletionFill)"
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 0, fill: 'var(--dt-tertiary)' }}
                />
                <Area
                  type="monotone"
                  dataKey="score"
                  name="score"
                  stroke="var(--dt-primary-container)"
                  strokeWidth={2.5}
                  fill="url(#dtScoreFill)"
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 0, fill: 'var(--dt-primary-container)' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Daily Focus Minutes"
          subtitle="Logged focus time compared with your daily target"
          className="xl:col-span-5"
          badge={
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container px-2.5 py-1 font-label text-label-sm text-on-surface-variant">
              <span className="h-2 w-2 rounded-full bg-primary-container" aria-hidden="true" />
              Focus
              <span className="ml-1 h-0.5 w-3 bg-warning" aria-hidden="true" />
              Target
            </span>
          }
        >
          <div
            className="h-72 w-full"
            role="img"
            aria-label={`Bar chart of daily focus minutes over the last ${rangeLabel}, with a target line at ${formatDuration(focusTarget)}`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartSeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid
                  vertical={false}
                  stroke="var(--dt-outline-variant)"
                  strokeDasharray="3 3"
                />
                <XAxis
                  dataKey="shortDate"
                  tick={AXIS_TICK}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={16}
                  tickMargin={8}
                />
                <YAxis
                  domain={[0, focusMaxHours * 60]}
                  ticks={focusTicks}
                  tick={AXIS_TICK}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value) => `${value / 60}h`}
                  width={48}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  labelStyle={TOOLTIP_LABEL_STYLE}
                  itemStyle={{ color: 'var(--dt-on-surface)' }}
                  cursor={{ fill: 'var(--dt-surface-container-high)', opacity: 0.5 }}
                  formatter={(value) => [formatDuration(value), 'Focus time']}
                />
                {focusTarget > 0 ? (
                  <ReferenceLine
                    y={focusTarget}
                    stroke="var(--dt-warning)"
                    strokeDasharray="4 4"
                    strokeWidth={1.5}
                  />
                ) : null}
                <Bar
                  dataKey="focusMinutes"
                  name="Focus minutes"
                  fill="var(--dt-primary-container)"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={26}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Category mix + daily table */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        <ChartCard
          title="Today’s Category Mix"
          subtitle="Where your logged productive minutes went"
          className="xl:col-span-4"
          badge={
            categoryData.length > 0 ? (
              <span className="shrink-0 font-mono text-mono-md tabular-nums text-on-surface-variant">
                {formatDuration(categoryTotal)}
              </span>
            ) : null
          }
        >
          {categoryData.length === 0 ? (
            <EmptyState
              compact
              icon="donut_large"
              title="No categorized time yet"
              description="Complete a productive time block or finish a focus session today and your category mix will appear here."
            />
          ) : (
            <>
              <div className="relative h-56 w-full" role="img" aria-label="Donut chart of today’s productive time by category">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="minutes"
                      nameKey="category"
                      innerRadius={62}
                      outerRadius={90}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {categoryData.map((entry, index) => (
                        <Cell
                          key={entry.category}
                          fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      labelStyle={TOOLTIP_LABEL_STYLE}
                      itemStyle={{ color: 'var(--dt-on-surface)' }}
                      formatter={(value, name) => [formatDuration(value), name]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-headline text-headline-md tabular-nums text-on-surface">
                    {formatDuration(categoryTotal)}
                  </span>
                  <span className="font-label text-label-sm text-on-surface-variant">logged today</span>
                </div>
              </div>

              <ul className="flex flex-col gap-2">
                {categoryData.map((item, index) => (
                  <li
                    key={item.category}
                    className="flex items-center justify-between gap-3 rounded border border-outline-variant bg-surface-container px-3 py-2"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: CATEGORY_COLORS[index % CATEGORY_COLORS.length] }}
                        aria-hidden="true"
                      />
                      <span className="truncate font-label text-label-lg text-on-surface">
                        {item.category}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 font-mono text-mono-md tabular-nums">
                      <span className="text-on-surface">{formatDuration(item.minutes)}</span>
                      <span className="w-9 text-right text-on-surface-variant">{item.pct}%</span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </ChartCard>

        <ChartCard
          title="Daily Breakdown"
          subtitle={`Every day in the last ${rangeLabel}, newest first`}
          className="xl:col-span-8"
          badge={
            <span className="shrink-0 rounded-full border border-outline-variant bg-surface-container px-2.5 py-1 font-label text-label-sm text-on-surface-variant">
              {summary.series.length} days
            </span>
          }
        >
          <div className="max-h-[28rem] overflow-auto rounded border border-outline-variant">
            <table className="w-full min-w-[560px] border-collapse text-left">
              <caption className="sr-only">
                Daily goal completion, productivity score, focus minutes, and productive time for the
                last {rangeLabel}
              </caption>
              <thead className="sticky top-0 z-10 bg-surface-container">
                <tr>
                  {['Date', 'Completion', 'Score', 'Focus', 'Productive'].map((heading) => (
                    <th
                      key={heading}
                      scope="col"
                      className={`border-b border-outline-variant px-3 py-2.5 font-label text-label-sm uppercase tracking-wider text-on-surface-variant ${
                        heading === 'Date' ? 'text-left' : 'text-right'
                      }`}
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableRows.map((day) => (
                  <tr
                    key={day.dateKey}
                    className={`border-b border-outline-variant/60 transition-colors last:border-b-0 hover:bg-surface-container-high/50 ${
                      day.isToday ? 'bg-primary/5' : ''
                    }`}
                  >
                    <th scope="row" className="whitespace-nowrap px-3 py-2.5 font-normal">
                      <span className="flex items-center gap-2">
                        <span className="font-label text-label-lg text-on-surface">
                          {day.shortDate}
                        </span>
                        <span className="font-body text-body-sm text-on-surface-variant">
                          {day.dayLabel}
                        </span>
                        {day.isToday ? (
                          <span className="rounded-full bg-primary/15 px-2 py-0.5 font-label text-label-sm text-primary">
                            Today
                          </span>
                        ) : null}
                      </span>
                    </th>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right">
                      <span className="inline-flex items-center justify-end gap-2">
                        <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-surface-container-highest sm:inline-block">
                          <span
                            className="block h-full rounded-full bg-tertiary"
                            style={{ width: `${clamp(day.completionRate, 0, 100)}%` }}
                          />
                        </span>
                        <span className="w-9 font-mono text-mono-md tabular-nums text-on-surface">
                          {day.completionRate}%
                        </span>
                      </span>
                    </td>
                    <td
                      className={`whitespace-nowrap px-3 py-2.5 text-right font-mono text-mono-md tabular-nums ${
                        day.score >= 75
                          ? TONE_TEXT.tertiary
                          : day.score >= 60
                            ? TONE_TEXT.primary
                            : TONE_TEXT.warning
                      }`}
                    >
                      {day.score}%
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-mono-md tabular-nums text-on-surface">
                      {formatDuration(day.focusMinutes)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-mono-md tabular-nums text-on-surface-variant">
                      {formatDuration(day.productiveMinutes)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
