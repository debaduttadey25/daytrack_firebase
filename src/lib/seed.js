import { subDays } from 'date-fns';
import {
  DATA_VERSION,
  DEFAULT_REFLECTION,
  DEFAULT_SETTINGS,
  BLOCK_CATEGORIES,
} from './constants';
import { toDateKey } from './dateUtils';

export const PRODUCTIVE_BLOCK_CATEGORIES = new Set([
  'Deep Work',
  'Study',
  'Work',
  'Health',
  'Admin',
]);

// Target patterns used only to shape the past-day sample records for the demo
// account. Real accounts never receive this data; their history is computed
// from the goals, blocks, and focus sessions stored in their own workspace.
const SAMPLE_RECENT_DAYS = [
  { completionRate: 86, focusMinutes: 265, plannedMinutes: 420, productiveMinutes: 350 },
  { completionRate: 60, focusMinutes: 120, plannedMinutes: 300, productiveMinutes: 200 },
  { completionRate: 78, focusMinutes: 210, plannedMinutes: 360, productiveMinutes: 300 },
  { completionRate: 87, focusMinutes: 300, plannedMinutes: 420, productiveMinutes: 390 },
  { completionRate: 82, focusMinutes: 240, plannedMinutes: 420, productiveMinutes: 350 },
  { completionRate: 68, focusMinutes: 180, plannedMinutes: 360, productiveMinutes: 280 },
];

const SAMPLE_OLDER_PATTERN = [
  [72, 360],
  [80, 420],
  [65, 360],
  [88, 420],
  [76, 360],
  [84, 420],
  [59, 360],
  [90, 420],
  [70, 420],
  [77, 360],
  [81, 420],
  [68, 360],
  [85, 420],
  [74, 360],
  [79, 420],
  [64, 360],
  [87, 420],
  [73, 360],
  [82, 420],
  [69, 360],
  [78, 420],
  [86, 420],
  [71, 360],
];

const SAMPLE_GOALS = [
  {
    title: 'Deep Work Sprint',
    description: 'Focused progress on the top priority for the day.',
    category: 'Work',
    priority: 'High',
    startTime: '08:00',
    durationMin: 90,
  },
  {
    title: 'Study & Practice',
    description: 'Review notes and work through practice problems.',
    category: 'Study',
    priority: 'Medium',
    startTime: '11:00',
    durationMin: 60,
  },
  {
    title: 'Inbox & Follow-ups',
    description: 'Clear messages and label anything that needs action.',
    category: 'Admin',
    priority: 'Medium',
    startTime: '15:00',
    durationMin: 45,
  },
  {
    title: 'Movement & Recovery',
    description: 'A short walk and mobility routine to reset energy.',
    category: 'Health',
    priority: 'Low',
    startTime: '17:30',
    durationMin: 30,
  },
];

const SAMPLE_BLOCKS = [
  { title: 'Deep Work', category: 'Deep Work', startTime: '08:00' },
  { title: 'Study Session', category: 'Study', startTime: '11:00' },
  { title: 'Work & Admin', category: 'Work', startTime: '15:00' },
];

function atDate(date, hours, minutes = 0) {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    hours,
    minutes,
    0,
    0,
  ).toISOString();
}

function distributeMinutes(totalMinutes, weights) {
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0) || 1;
  const rounded = Math.max(60, Math.round(totalMinutes / 15) * 15);
  const values = weights.map((weight) =>
    Math.max(15, Math.round(((rounded * weight) / totalWeight) / 15) * 15),
  );
  const difference = rounded - values.reduce((sum, value) => sum + value, 0);
  values[values.length - 1] = Math.max(15, values[values.length - 1] + difference);
  return values;
}

function buildSamplePastDays(now) {
  const goals = [];
  const blocks = [];
  const focusSessions = [];

  for (let daysAgo = 1; daysAgo <= 29; daysAgo += 1) {
    const date = subDays(now, daysAgo);
    const dateKey = toDateKey(date);

    let pattern;
    if (daysAgo <= SAMPLE_RECENT_DAYS.length) {
      pattern = SAMPLE_RECENT_DAYS[daysAgo - 1];
    } else {
      const [completionRate, plannedMinutes] =
        SAMPLE_OLDER_PATTERN[(daysAgo - 7) % SAMPLE_OLDER_PATTERN.length];
      const variation = (daysAgo * 13) % 17;
      pattern = {
        completionRate,
        plannedMinutes,
        focusMinutes: Math.round(plannedMinutes * (0.48 + variation / 100)),
        productiveMinutes: Math.round(
          plannedMinutes * (0.62 + ((daysAgo * 7) % 24) / 100),
        ),
      };
    }

    const totalGoals = 4;
    const completedGoals = Math.max(
      0,
      Math.min(totalGoals, Math.round((pattern.completionRate / 100) * totalGoals)),
    );

    SAMPLE_GOALS.forEach((template, index) => {
      const completed = index < completedGoals;
      goals.push({
        id: `sample-goal-${dateKey}-${index + 1}`,
        ...template,
        date: dateKey,
        notes: '',
        completed,
        completedAt: completed ? atDate(date, 8 + index * 2, 30) : null,
        createdAt: atDate(date, 6, 15 + index * 5),
      });
    });

    const blockDurations = distributeMinutes(
      Math.min(pattern.plannedMinutes, 480),
      [0.4, 0.35, 0.25],
    );
    const productiveTotal = Math.min(pattern.productiveMinutes, pattern.plannedMinutes);
    let assignedActual = 0;

    SAMPLE_BLOCKS.forEach((template, index) => {
      const durationMin = blockDurations[index];
      const isLast = index === SAMPLE_BLOCKS.length - 1;
      const proportional = Math.round(
        (productiveTotal * durationMin) / Math.max(1, pattern.plannedMinutes),
      );
      const actualMin = isLast
        ? Math.max(0, Math.min(durationMin, productiveTotal - assignedActual))
        : Math.max(0, Math.min(durationMin, proportional));
      assignedActual += actualMin;

      blocks.push({
        id: `sample-block-${dateKey}-${index + 1}`,
        title: template.title,
        category: BLOCK_CATEGORIES.includes(template.category)
          ? template.category
          : 'Deep Work',
        date: dateKey,
        startTime: template.startTime,
        durationMin,
        status: 'completed',
        actualMin,
        notes: '',
        createdAt: atDate(date, 6, 30 + index * 5),
      });
    });

    const firstSession = Math.round(pattern.focusMinutes * 0.55);
    const secondSession = Math.max(0, pattern.focusMinutes - firstSession);
    const sessionMinutes = [firstSession, secondSession].filter((minutes) => minutes > 0);
    const sessionCategories = ['Deep Work', 'Study'];

    sessionMinutes.forEach((minutes, index) => {
      focusSessions.push({
        id: `sample-focus-${dateKey}-${index + 1}`,
        date: dateKey,
        label: index === 0 ? 'Morning deep work' : 'Afternoon study block',
        category: sessionCategories[index] || 'Deep Work',
        minutes,
        goalId: null,
        completedAt: atDate(date, index === 0 ? 10 : 16, index === 0 ? 15 : 20),
      });
    });
  }

  return { goals, blocks, focusSessions };
}

/** A clean, empty workspace for a newly registered user. */
export function createEmptyData(now = new Date()) {
  return {
    version: DATA_VERSION,
    goals: [],
    blocks: [],
    focusSessions: [],
    aiChats: [],
    reflections: {},
    history: {},
    settings: { ...DEFAULT_SETTINGS },
    readNotificationIds: [],
    meta: {
      createdAt: now.toISOString(),
      seedDate: toDateKey(now),
      sample: false,
    },
  };
}

/** Sample workspace for the shared demo account only. */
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

  const pastDays = buildSamplePastDays(now);

  return {
    version: DATA_VERSION,
    goals: [...goals, ...pastDays.goals],
    blocks: [...blocks, ...pastDays.blocks],
    focusSessions: [...focusSessions, ...pastDays.focusSessions],
    aiChats: [],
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
    history: {},
    settings: { ...DEFAULT_SETTINGS },
    readNotificationIds: [],
    meta: {
      createdAt: now.toISOString(),
      seedDate: today,
      sample: true,
    },
  };
}
