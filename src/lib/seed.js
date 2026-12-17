import { format, subDays } from 'date-fns';
import {
  DATA_VERSION,
  DEFAULT_REFLECTION,
  DEFAULT_SETTINGS,
} from './constants';
import { toDateKey } from './dateUtils';

export const PRODUCTIVE_BLOCK_CATEGORIES = new Set([
  'Deep Work',
  'Study',
  'Work',
  'Health',
  'Admin',
]);

const RECENT_DAYS = [
  // Index 0 = yesterday, index 5 = six days ago
  { completionRate: 86, score: 74, focusMinutes: 265, plannedMinutes: 420, productiveMinutes: 350 },
  { completionRate: 60, score: 62, focusMinutes: 120, plannedMinutes: 300, productiveMinutes: 200 },
  { completionRate: 78, score: 75, focusMinutes: 210, plannedMinutes: 360, productiveMinutes: 300 },
  { completionRate: 87, score: 83, focusMinutes: 300, plannedMinutes: 420, productiveMinutes: 390 },
  { completionRate: 82, score: 78, focusMinutes: 240, plannedMinutes: 420, productiveMinutes: 350 },
  { completionRate: 68, score: 70, focusMinutes: 180, plannedMinutes: 360, productiveMinutes: 280 },
];

const OLDER_PATTERN = [
  [72, 72, 360], [80, 78, 420], [65, 66, 360], [88, 84, 420], [76, 74, 360],
  [84, 80, 420], [59, 61, 360], [90, 85, 420], [70, 71, 420], [77, 76, 360],
  [81, 79, 420], [68, 69, 360], [85, 82, 420], [74, 73, 360], [79, 77, 420],
  [64, 65, 360], [87, 83, 420], [73, 72, 360], [82, 80, 420], [69, 68, 360],
  [78, 76, 420], [86, 82, 420], [71, 70, 360],
];

function buildHistory(today) {
  const history = {};

  for (let daysAgo = 1; daysAgo <= 29; daysAgo += 1) {
    const key = toDateKey(subDays(today, daysAgo));

    if (daysAgo <= RECENT_DAYS.length) {
      history[key] = { ...RECENT_DAYS[daysAgo - 1] };
      continue;
    }

    const [completionRate, score, plannedMinutes] = OLDER_PATTERN[(daysAgo - 7) % OLDER_PATTERN.length];
    const variation = (daysAgo * 13) % 17;
    const focusMinutes = Math.round(plannedMinutes * (0.48 + variation / 100));
    const productiveMinutes = Math.round(plannedMinutes * (0.62 + ((daysAgo * 7) % 24) / 100));
    history[key] = { completionRate, score, focusMinutes, plannedMinutes, productiveMinutes };
  }

  return history;
}

export function createSeedData(now = new Date()) {
  const today = toDateKey(now);
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();

  const at = (hours, minutes = 0) =>
    new Date(year, month, day, hours, minutes, 0, 0).toISOString();

  const goals = [
    {
      id: 'goal-1',
      title: 'Dynamic Programming Set',
      description: 'Solve 3 graph & knapsack problems on LeetCode.',
      category: 'DSA Practice',
      priority: 'High',
      date: today,
      startTime: '07:00',
      durationMin: 90,
      notes: 'Focus on state transitions before writing code.',
      completed: true,
      completedAt: at(8, 30),
      createdAt: at(5, 45),
    },
    {
      id: 'goal-2',
      title: 'Build Dashboard Telemetry API',
      description: 'Implement aggregation endpoint and unit tests for daily metrics.',
      category: 'Development',
      priority: 'High',
      date: today,
      startTime: '14:00',
      durationMin: 180,
      notes: 'Ship behind a feature flag; add contract tests.',
      completed: false,
      completedAt: null,
      createdAt: at(6, 10),
    },
    {
      id: 'goal-3',
      title: 'Distributed Cache Architecture Notes',
      description: 'Review consistent hashing and write-through eviction strategies.',
      category: 'System Design',
      priority: 'Medium',
      date: today,
      startTime: '20:00',
      durationMin: 60,
      notes: '',
      completed: false,
      completedAt: null,
      createdAt: at(6, 15),
    },
    {
      id: 'goal-4',
      title: 'Ship Design System Tokens',
      description: 'Finalize color tokens and document component variants.',
      category: 'Development',
      priority: 'Medium',
      date: today,
      startTime: '09:00',
      durationMin: 60,
      notes: '',
      completed: true,
      completedAt: at(9, 50),
      createdAt: at(6, 20),
    },
    {
      id: 'goal-5',
      title: 'Morning Mobility Routine',
      description: '15 minutes of stretching followed by a short walk.',
      category: 'Health',
      priority: 'Low',
      date: today,
      startTime: '06:00',
      durationMin: 30,
      notes: '',
      completed: true,
      completedAt: at(6, 40),
      createdAt: at(6, 0),
    },
    {
      id: 'goal-6',
      title: 'Review System Design Primer',
      description: 'Skim consistency patterns and summarize trade-offs.',
      category: 'System Design',
      priority: 'Low',
      date: today,
      startTime: '11:30',
      durationMin: 45,
      notes: '',
      completed: true,
      completedAt: at(12, 10),
      createdAt: at(6, 25),
    },
    {
      id: 'goal-7',
      title: 'Inbox Zero & PR Triage',
      description: 'Clear review requests and label follow-ups.',
      category: 'Work',
      priority: 'Medium',
      date: today,
      startTime: '13:10',
      durationMin: 45,
      notes: '',
      completed: true,
      completedAt: at(13, 55),
      createdAt: at(6, 30),
    },
    {
      id: 'goal-8',
      title: 'Read 20 Pages — Designing Data-Intensive Applications',
      description: 'Chapter 5: replication and leader failover.',
      category: 'Study',
      priority: 'Low',
      date: today,
      startTime: '21:00',
      durationMin: 30,
      notes: '',
      completed: true,
      completedAt: at(21, 35),
      createdAt: at(6, 35),
    },
  ];

  const blocks = [
    {
      id: 'block-1',
      title: 'Morning Routine',
      category: 'Routine',
      date: today,
      startTime: '06:00',
      durationMin: 60,
      status: 'completed',
      actualMin: 60,
      notes: 'Hydrate, stretch, and plan the day.',
      createdAt: at(5, 40),
    },
    {
      id: 'block-2',
      title: 'DSA Practice',
      category: 'Study',
      date: today,
      startTime: '07:00',
      durationMin: 120,
      status: 'completed',
      actualMin: 90,
      notes: 'Graph traversal and knapsack patterns.',
      createdAt: at(5, 45),
    },
    {
      id: 'block-3',
      title: 'Breakfast',
      category: 'Break',
      date: today,
      startTime: '09:00',
      durationMin: 60,
      status: 'completed',
      actualMin: 60,
      notes: '',
      createdAt: at(5, 50),
    },
    {
      id: 'block-4',
      title: 'Office Work',
      category: 'Work',
      date: today,
      startTime: '10:00',
      durationMin: 180,
      status: 'completed',
      actualMin: 180,
      notes: 'Sprint planning, code reviews, and team sync.',
      createdAt: at(5, 55),
    },
    {
      id: 'block-5',
      title: 'Lunch',
      category: 'Break',
      date: today,
      startTime: '13:00',
      durationMin: 60,
      status: 'completed',
      actualMin: 60,
      notes: '',
      createdAt: at(6, 0),
    },
    {
      id: 'block-6',
      title: 'Development',
      category: 'Deep Work',
      date: today,
      startTime: '14:00',
      durationMin: 120,
      status: 'in-progress',
      actualMin: 105,
      notes: 'Telemetry API aggregation endpoint.',
      createdAt: at(6, 5),
    },
    {
      id: 'block-7',
      title: 'Inbox & PR Triage',
      category: 'Admin',
      date: today,
      startTime: '17:00',
      durationMin: 45,
      status: 'missed',
      actualMin: 0,
      notes: 'Deferred because the afternoon deep-work block ran long.',
      createdAt: at(6, 10),
    },
    {
      id: 'block-8',
      title: 'Exercise',
      category: 'Health',
      date: today,
      startTime: '18:00',
      durationMin: 60,
      status: 'upcoming',
      actualMin: 0,
      notes: 'Strength session at the gym.',
      createdAt: at(6, 15),
    },
    {
      id: 'block-9',
      title: 'System Design',
      category: 'Study',
      date: today,
      startTime: '20:00',
      durationMin: 60,
      status: 'upcoming',
      actualMin: 0,
      notes: 'Distributed cache deep dive.',
      createdAt: at(6, 20),
    },
    {
      id: 'block-10',
      title: 'Revision',
      category: 'Study',
      date: today,
      startTime: '21:00',
      durationMin: 60,
      status: 'upcoming',
      actualMin: 0,
      notes: 'Spaced repetition and notes cleanup.',
      createdAt: at(6, 25),
    },
  ];

  const focusSessions = [
    {
      id: 'focus-1',
      date: today,
      label: 'Graph DP problem set',
      category: 'Study',
      minutes: 60,
      goalId: 'goal-1',
      completedAt: at(8, 40),
    },
    {
      id: 'focus-2',
      date: today,
      label: 'Office work sprint',
      category: 'Work',
      minutes: 90,
      goalId: 'goal-4',
      completedAt: at(11, 45),
    },
    {
      id: 'focus-3',
      date: today,
      label: 'Telemetry API endpoints',
      category: 'Deep Work',
      minutes: 50,
      goalId: 'goal-2',
      completedAt: at(15, 10),
    },
    {
      id: 'focus-4',
      date: today,
      label: 'Design review reading',
      category: 'Study',
      minutes: 60,
      goalId: 'goal-3',
      completedAt: at(16, 30),
    },
  ];

  return {
    version: DATA_VERSION,
    goals,
    blocks,
    focusSessions,
    reflections: {
      [today]: {
        ...DEFAULT_REFLECTION,
        accomplish:
          'Shipped the telemetry API endpoints and finished 3 dynamic programming problems before 9 AM.',
        prevent:
          'An unplanned afternoon sync pushed Development past 5 PM, leaving no buffer for PR triage.',
        improve:
          'Add a 30-minute buffer block at 4:30 PM so evening exercise stays protected.',
        updatedAt: at(16, 45),
      },
    },
    history: buildHistory(now),
    settings: { ...DEFAULT_SETTINGS },
    readNotificationIds: [],
    meta: {
      createdAt: now.toISOString(),
      seedDate: today,
    },
  };
}

/** Return a seeded history entry for a date if available (used by analytics). */
export function getSeedHistoryPreview(now = new Date()) {
  return buildHistory(now);
}

export function formatHistoryDate(date) {
  return format(date, 'yyyy-MM-dd');
}
