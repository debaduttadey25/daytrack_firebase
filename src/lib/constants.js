export const APP_NAME = 'DayTrack';
export const APP_TAGLINE = 'Performance OS';

export const DEMO_ACCOUNT = Object.freeze({
  id: 'user-demo-alex',
  name: 'Alex Morgan',
  email: 'alex@daytrack.app',
  role: 'Product Engineer',
  password: 'daytrack123',
});

export function isDemoAccountEmail(email) {
  return String(email || '').trim().toLowerCase() === DEMO_ACCOUNT.email.toLowerCase();
}

export const PRIORITIES = ['High', 'Medium', 'Low'];

export const GOAL_CATEGORIES = [
  'Development',
  'DSA Practice',
  'System Design',
  'Health',
  'Work',
  'Study',
  'Admin',
  'Personal',
];

export const BLOCK_CATEGORIES = [
  'Deep Work',
  'Study',
  'Work',
  'Health',
  'Admin',
  'Routine',
  'Break',
];

export const NON_PRODUCTIVE_CATEGORIES = ['Break', 'Routine'];

export const DAY_START_MIN = 5 * 60; // 05:00
export const DAY_END_MIN = 24 * 60; // 24:00

export const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120, 150, 180, 240];

export const TIMER_PRESETS = {
  focus: [25, 45, 60, 90],
  break: [5, 10, 15],
};

export const DEFAULT_SETTINGS = Object.freeze({
  dailyFocusTargetMin: 360,
  notificationsEnabled: true,
  plan: 'free',
});

export const AI_CHAT_DAILY_FREE_LIMIT = 4;

export const DEFAULT_REFLECTION = Object.freeze({
  accomplish: '',
  prevent: '',
  improve: '',
});

export const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: 'dashboard', end: true },
  { to: '/goals', label: 'My Goals', icon: 'check_circle' },
  { to: '/timetable', label: 'Daily Timetable', icon: 'calendar_today' },
  { to: '/focus', label: 'Focus Timer', icon: 'timer' },
  { to: '/reports', label: 'Daily Reports', icon: 'assessment' },
  { to: '/analytics', label: 'Analytics', icon: 'bar_chart' },
];

export const DATA_VERSION = 1;
