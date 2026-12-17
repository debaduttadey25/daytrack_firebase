import { subDays } from 'date-fns';
import {
  DAY_END_MIN,
  DAY_START_MIN,
  DEFAULT_REFLECTION,
  DEFAULT_SETTINGS,
  NON_PRODUCTIVE_CATEGORIES,
} from './constants';
import {
  addMinutesToTime,
  clamp,
  formatDayLabel,
  formatDuration,
  formatShortDate,
  formatTime12,
  fromDateKey,
  nowInMinutes,
  timeToMinutes,
  toDateKey,
} from './dateUtils';

export function isProductiveBlock(block) {
  return !NON_PRODUCTIVE_CATEGORIES.includes(block.category);
}

export function getBlockEndTime(block) {
  return addMinutesToTime(block.startTime, block.durationMin);
}

export function getBlockActual(block) {
  return clamp(Number(block.actualMin) || 0, 0, Number(block.durationMin) || 0);
}

export function getGoalStatus(goal, now = new Date()) {
  if (goal.completed) return 'completed';
  if (!goal.startTime) return 'upcoming';

  const start = timeToMinutes(goal.startTime);
  const end = start + (Number(goal.durationMin) || 0);
  const current = nowInMinutes(now);

  if (current >= start && current < end) return 'in-progress';
  if (current >= end) return 'pending';
  return 'upcoming';
}

export function sortBlocks(blocks) {
  return [...blocks].sort((a, b) => {
    const diff = timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
    if (diff !== 0) return diff;
    return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
  });
}

export function sortGoals(goals) {
  return [...goals].sort((a, b) => {
    const aStart = a.startTime ? timeToMinutes(a.startTime) : Number.MAX_SAFE_INTEGER;
    const bStart = b.startTime ? timeToMinutes(b.startTime) : Number.MAX_SAFE_INTEGER;
    return aStart - bStart;
  });
}

export function getTodayGoals(data, dateKey) {
  return data.goals.filter((goal) => goal.date === dateKey);
}

export function getTodayBlocks(data, dateKey) {
  return sortBlocks(data.blocks.filter((block) => block.date === dateKey));
}

export function getTodayFocusSessions(data, dateKey) {
  return data.focusSessions
    .filter((session) => session.date === dateKey)
    .sort((a, b) => String(b.completedAt || '').localeCompare(String(a.completedAt || '')));
}

export function computeDayMetrics(data, dateKey, { includeDelta = true } = {}) {
  const goals = getTodayGoals(data, dateKey);
  const blocks = getTodayBlocks(data, dateKey);
  const focusSessions = getTodayFocusSessions(data, dateKey);
  const settings = { ...DEFAULT_SETTINGS, ...(data.settings || {}) };

  const totalGoals = goals.length;
  const completedGoals = goals.filter((goal) => goal.completed).length;
  const pendingGoals = totalGoals - completedGoals;
  const completionRate = totalGoals > 0 ? Math.round((completedGoals / totalGoals) * 100) : 0;

  const focusMinutes = focusSessions.reduce((sum, session) => sum + (Number(session.minutes) || 0), 0);
  const focusTargetMin = Math.max(0, Number(settings.dailyFocusTargetMin) || 0);
  const focusRate = focusTargetMin > 0 ? Math.round((focusMinutes / focusTargetMin) * 100) : 0;
  const focusRemaining = Math.max(0, focusTargetMin - focusMinutes);

  // Utilization measures execution efficiency on productive blocks that were
  // actually attempted (completed or in progress). Missed blocks are penalised
  // separately through schedule adherence.
  const attemptedProductive = blocks.filter(
    (block) =>
      isProductiveBlock(block) &&
      (block.status === 'completed' || block.status === 'in-progress'),
  );
  const plannedMinutes = attemptedProductive.reduce(
    (sum, block) => sum + (Number(block.durationMin) || 0),
    0,
  );
  const productiveMinutes = attemptedProductive.reduce((sum, block) => sum + getBlockActual(block), 0);
  const utilization = plannedMinutes > 0 ? Math.round((productiveMinutes / plannedMinutes) * 100) : 0;
  const variance = plannedMinutes - productiveMinutes;

  const adherenceBlocks = blocks.filter((block) =>
    ['completed', 'in-progress', 'missed'].includes(block.status),
  );
  const completedBlocks = blocks.filter((block) => block.status === 'completed');
  const inProgressBlocks = blocks.filter((block) => block.status === 'in-progress');
  const missedBlocks = blocks.filter((block) => block.status === 'missed');
  const upcomingBlocks = blocks.filter((block) => block.status === 'upcoming');

  const adherenceNumerator =
    completedBlocks.length +
    inProgressBlocks.reduce((sum, block) => {
      const duration = Number(block.durationMin) || 0;
      return sum + (duration > 0 ? getBlockActual(block) / duration : 0);
    }, 0);
  const scheduleAdherence =
    adherenceBlocks.length > 0
      ? Math.round((adherenceNumerator / adherenceBlocks.length) * 100)
      : 0;

  const hasAnyData = totalGoals > 0 || blocks.length > 0 || focusSessions.length > 0;
  const score = hasAnyData
    ? Math.round(
        completionRate * 0.3 +
          clamp(utilization, 0, 100) * 0.25 +
          clamp(focusRate, 0, 100) * 0.25 +
          clamp(scheduleAdherence, 0, 100) * 0.2,
      )
    : 0;

  let scoreDelta = null;
  if (includeDelta) {
    const yesterdayKey = toDateKey(subDays(fromDateKey(dateKey), 1));
    const yesterday = computeDayMetrics(data, yesterdayKey, { includeDelta: false });
    scoreDelta = yesterday.hasAnyData ? score - yesterday.score : null;
  }

  const categoryMap = new Map();
  for (const block of attemptedProductive) {
    const actual = getBlockActual(block);
    if (actual <= 0) continue;
    categoryMap.set(block.category, (categoryMap.get(block.category) || 0) + actual);
  }
  const categoryTotals = [...categoryMap.entries()]
    .map(([category, minutes]) => ({ category, minutes }))
    .sort((a, b) => b.minutes - a.minutes);
  const topCategory = categoryTotals[0] || null;

  return {
    dateKey,
    goals,
    blocks,
    focusSessions,
    totalGoals,
    completedGoals,
    pendingGoals,
    completionRate,
    focusMinutes,
    focusTargetMin,
    focusRate,
    focusRemaining,
    plannedMinutes,
    productiveMinutes,
    utilization,
    variance,
    scheduleAdherence,
    score,
    hasAnyData,
    scoreDelta,
    totalBlocks: blocks.length,
    completedBlockCount: completedBlocks.length,
    inProgressBlockCount: inProgressBlocks.length,
    missedBlockCount: missedBlocks.length,
    upcomingBlockCount: upcomingBlocks.length,
    missedBlocks,
    upcomingBlocks,
    categoryTotals,
    topCategory,
    settingNotifications: settings.notificationsEnabled !== false,
  };
}

export function getHistoryEntry(data, dateKey) {
  const day = computeDayMetrics(data, dateKey, { includeDelta: false });
  return {
    completionRate: day.completionRate,
    score: day.score,
    focusMinutes: day.focusMinutes,
    plannedMinutes: day.plannedMinutes,
    productiveMinutes: day.productiveMinutes,
    hasAnyData: day.hasAnyData,
  };
}

export function getDailySeries(data, todayKey, days, todayMetrics) {
  const todayDate = fromDateKey(todayKey);
  const series = [];

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = subDays(todayDate, offset);
    const dateKey = toDateKey(date);
    const isToday = offset === 0;
    const base = isToday
      ? {
          completionRate: todayMetrics.completionRate,
          score: todayMetrics.score,
          focusMinutes: todayMetrics.focusMinutes,
          plannedMinutes: todayMetrics.plannedMinutes,
          productiveMinutes: todayMetrics.productiveMinutes,
          hasAnyData: todayMetrics.hasAnyData,
        }
      : getHistoryEntry(data, dateKey);

    series.push({
      ...base,
      dateKey,
      isToday,
      dayLabel: formatDayLabel(date),
      shortDate: formatShortDate(date),
      productiveHours: Math.round((base.productiveMinutes / 60) * 10) / 10,
    });
  }

  return series;
}

export function getWeeklySeries(data, todayKey, todayMetrics) {
  return getDailySeries(data, todayKey, 7, todayMetrics);
}

export function averageOf(values) {
  if (!values.length) return 0;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

export function getCategoryBreakdown(data, dateKey) {
  const blocks = getTodayBlocks(data, dateKey).filter(
    (block) =>
      isProductiveBlock(block) &&
      (block.status === 'completed' || block.status === 'in-progress'),
  );
  const map = new Map();
  for (const block of blocks) {
    const actual = getBlockActual(block);
    if (actual <= 0) continue;
    map.set(block.category, (map.get(block.category) || 0) + actual);
  }
  const items = [...map.entries()]
    .map(([category, minutes]) => ({ category, minutes }))
    .sort((a, b) => b.minutes - a.minutes);
  const total = items.reduce((sum, item) => sum + item.minutes, 0);
  return items.map((item) => ({
    ...item,
    pct: total > 0 ? Math.round((item.minutes / total) * 100) : 0,
  }));
}

export function getStreak(data, todayKey, todayMetrics, threshold = 70, maxLookback = 120) {
  let streak = 0;
  const todayDate = fromDateKey(todayKey);

  if (todayMetrics.completionRate >= threshold) streak += 1;
  else return 0;

  for (let offset = 1; offset <= maxLookback; offset += 1) {
    const key = toDateKey(subDays(todayDate, offset));
    const day = computeDayMetrics(data, key, { includeDelta: false });
    if (day.hasAnyData && day.completionRate >= threshold) streak += 1;
    else break;
  }

  return streak;
}

export function getAnalyticsSummary(data, todayKey, todayMetrics, rangeDays) {
  const series = getDailySeries(data, todayKey, rangeDays, todayMetrics);
  const avgCompletion = Math.round(
    series.reduce((sum, day) => sum + day.completionRate, 0) / Math.max(1, series.length),
  );
  const avgScore = Math.round(
    series.reduce((sum, day) => sum + day.score, 0) / Math.max(1, series.length),
  );
  const totalFocusMinutes = series.reduce((sum, day) => sum + day.focusMinutes, 0);
  const totalProductiveMinutes = series.reduce((sum, day) => sum + day.productiveMinutes, 0);

  let bestDay = null;
  for (const day of series) {
    if (!bestDay) {
      bestDay = day;
      continue;
    }
    if (day.score > bestDay.score || (day.score === bestDay.score && day.completionRate > bestDay.completionRate)) {
      bestDay = day;
    }
  }

  return {
    series,
    avgCompletion,
    avgScore,
    totalFocusMinutes,
    totalProductiveMinutes,
    bestDay: series.some((day) => day.hasAnyData) ? bestDay : null,
    hasData: series.some((day) => day.hasAnyData),
    daysTracked: series.filter((day) => day.hasAnyData).length,
    streak: getStreak(data, todayKey, todayMetrics),
  };
}

export function getScoreBand(score) {
  if (score >= 85) return { label: 'Excellent Day', tone: 'tertiary', icon: 'workspace_premium' };
  if (score >= 75) return { label: 'Strong Day', tone: 'tertiary', icon: 'trending_up' };
  if (score >= 60) return { label: 'Solid Day', tone: 'primary', icon: 'thumb_up' };
  if (score >= 40) return { label: 'Building Momentum', tone: 'warning', icon: 'bolt' };
  return { label: 'Needs Focus', tone: 'error', icon: 'priority_high' };
}

export function getBlockProgressTone(block) {
  if (block.status === 'missed' || getBlockActual(block) <= 0) return 'error';
  if (getBlockActual(block) >= Number(block.durationMin)) return 'tertiary';
  if (block.status === 'in-progress') return 'secondary';
  return 'primary';
}

export function buildInsights(metrics) {
  const insights = [];

  if (metrics.totalGoals === 0) {
    insights.push({
      icon: 'flag',
      tone: 'primary',
      text: 'No goals were planned for today. Add one or two outcomes that would make the day feel complete.',
    });
  } else if (metrics.completedGoals === metrics.totalGoals) {
    insights.push({
      icon: 'check_circle',
      tone: 'tertiary',
      text: `You completed all ${metrics.totalGoals} goals on your list — a perfect completion rate for today.`,
    });
  } else {
    insights.push({
      icon: 'check_circle',
      tone: 'tertiary',
      text: `You completed ${metrics.completedGoals} out of ${metrics.totalGoals} goals, achieving ${metrics.completionRate}% of your daily target.`,
    });
  }

  if (metrics.topCategory) {
    insights.push({
      icon: 'trending_up',
      tone: 'primary',
      text: `Your most productive category was ${metrics.topCategory.category} (${formatDuration(metrics.topCategory.minutes)} logged).`,
    });
  } else {
    insights.push({
      icon: 'trending_up',
      tone: 'primary',
      text: 'No productive time has been logged yet. Complete a work block or run a focus session to establish your strongest category.',
    });
  }

  if (metrics.plannedMinutes === 0) {
    insights.push({
      icon: 'schedule',
      tone: 'warning',
      text: 'No productive blocks have been attempted yet, so utilization is waiting on your first work block.',
    });
  } else if (metrics.variance > 0) {
    insights.push({
      icon: 'schedule',
      tone: 'warning',
      text: `You logged ${formatDuration(metrics.variance)} less than planned on focused work across attempted blocks.`,
    });
  } else if (metrics.variance < 0) {
    insights.push({
      icon: 'schedule',
      tone: 'tertiary',
      text: `You logged ${formatDuration(Math.abs(metrics.variance))} more than planned on focused work — protect that recovery time.`,
    });
  } else {
    insights.push({
      icon: 'schedule',
      tone: 'tertiary',
      text: 'You matched your planned focus time exactly across attempted blocks.',
    });
  }

  if (metrics.missedBlocks.length > 0) {
    const titles = metrics.missedBlocks.map((block) => block.title).join(', ');
    insights.push({
      icon: 'event_busy',
      tone: 'error',
      text: `${metrics.missedBlocks.length} ${metrics.missedBlocks.length === 1 ? 'activity was' : 'activities were'} missed or deferred: ${titles}.`,
    });
  } else if (metrics.upcomingBlocks.length > 0) {
    const next = metrics.upcomingBlocks[0];
    insights.push({
      icon: 'event_available',
      tone: 'primary',
      text: `No scheduled blocks have been missed. Up next: ${next.title} at ${formatTime12(next.startTime)}.`,
    });
  } else {
    insights.push({
      icon: 'event_available',
      tone: 'tertiary',
      text: 'No scheduled blocks were missed today — excellent schedule adherence.',
    });
  }

  return insights;
}

export function buildNotifications(metrics) {
  if (metrics.settingNotifications === false) return [];

  const notifications = [];

  if (metrics.pendingGoals > 0) {
    notifications.push({
      id: `goals-open-${metrics.pendingGoals}`,
      icon: 'flag',
      tone: 'warning',
      title: `${metrics.pendingGoals} ${metrics.pendingGoals === 1 ? 'goal is' : 'goals are'} still open`,
      body: 'Close out the remaining items before the day wraps up.',
      to: '/goals',
    });
  }

  if (metrics.missedBlocks.length > 0) {
    const names = metrics.missedBlocks.map((block) => block.title).join(', ');
    notifications.push({
      id: `blocks-missed-${metrics.missedBlocks.map((block) => block.id).join('-')}`,
      icon: 'event_busy',
      tone: 'error',
      title: `${metrics.missedBlocks.length} ${metrics.missedBlocks.length === 1 ? 'block was' : 'blocks were'} missed`,
      body: `${names} — reschedule it or mark it complete.`,
      to: '/timetable',
    });
  }

  if (metrics.upcomingBlocks.length > 0) {
    const next = metrics.upcomingBlocks[0];
    notifications.push({
      id: `next-block-${next.id}`,
      icon: 'event',
      tone: 'primary',
      title: `Up next: ${next.title}`,
      body: `${formatTime12(next.startTime)} – ${formatTime12(getBlockEndTime(next))} · ${next.category}`,
      to: '/timetable',
    });
  }

  if (metrics.focusTargetMin > 0) {
    if (metrics.focusRemaining > 0) {
      notifications.push({
        id: 'focus-target',
        icon: 'timer',
        tone: 'secondary',
        title: 'Focus time remaining',
        body: `You're ${formatDuration(metrics.focusRemaining)} away from your ${formatDuration(metrics.focusTargetMin)} daily target.`,
        to: '/focus',
      });
    } else {
      notifications.push({
        id: 'focus-target',
        icon: 'workspace_premium',
        tone: 'tertiary',
        title: 'Daily focus target reached',
        body: `${formatDuration(metrics.focusMinutes)} logged — ${metrics.focusRate}% of your target.`,
        to: '/focus',
      });
    }
  }

  return notifications;
}

/** Find a conflicting block on the same date, or null when the slot is free. */
export function findOverlap(blocks, candidate) {
  const start = timeToMinutes(candidate.startTime);
  const end = start + (Number(candidate.durationMin) || 0);

  for (const block of blocks) {
    if (block.id === candidate.id) continue;
    if (block.date !== candidate.date) continue;
    const otherStart = timeToMinutes(block.startTime);
    const otherEnd = otherStart + (Number(block.durationMin) || 0);
    if (start < otherEnd && otherStart < end) return block;
  }

  return null;
}

export function validateBlockWindow(startTime, durationMin) {
  const start = timeToMinutes(startTime);
  const duration = Number(durationMin) || 0;
  const end = start + duration;

  if (!Number.isFinite(start) || duration <= 0) {
    return 'Enter a valid start time and duration.';
  }
  if (start < DAY_START_MIN) return 'Blocks cannot start before 05:00 AM.';
  if (end > DAY_END_MIN) return 'This block would run past midnight. Choose an earlier time or shorter duration.';
  return null;
}

export function getReflection(data, dateKey) {
  return { ...DEFAULT_REFLECTION, ...(data.reflections?.[dateKey] || {}) };
}

export function getYesterdayKey(dateKey) {
  return toDateKey(subDays(fromDateKey(dateKey), 1));
}
