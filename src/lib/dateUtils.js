import { format, parse, subDays } from 'date-fns';

export function toDateKey(date = new Date()) {
  return format(date, 'yyyy-MM-dd');
}

export function fromDateKey(key) {
  return parse(key, 'yyyy-MM-dd', new Date());
}

export function shiftDateKey(key, amount) {
  return toDateKey(subDays(fromDateKey(key), -amount));
}

export function formatHeaderDate(date = new Date()) {
  return format(date, 'EEEE, MMM d, yyyy');
}

export function formatFullDate(date = new Date()) {
  return format(date, 'EEEE, MMMM d, yyyy');
}

export function formatShortDate(value) {
  const date = typeof value === 'string' ? fromDateKey(value) : value;
  return format(date, 'MMM d');
}

export function formatDayLabel(value) {
  const date = typeof value === 'string' ? fromDateKey(value) : value;
  return format(date, 'EEE');
}

export function isTodayKey(key) {
  return key === toDateKey();
}

/** Convert "HH:mm" (24h) into minutes from midnight. */
export function timeToMinutes(time) {
  if (typeof time !== 'string') return 0;
  const [hours = '0', minutes = '0'] = time.split(':');
  const h = Number(hours);
  const m = Number(minutes);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

/** Convert minutes from midnight into "HH:mm" (supports 24:00). */
export function minutesToTime(totalMinutes) {
  const safe = Math.max(0, Math.min(24 * 60, Math.round(totalMinutes)));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function addMinutesToTime(time, minutes) {
  return minutesToTime(timeToMinutes(time) + minutes);
}

/** Format minutes-from-midnight or "HH:mm" as "07:00 AM". */
export function formatTime12(value) {
  const total = typeof value === 'number' ? value : timeToMinutes(value);
  const wrapped = ((total % 1440) + 1440) % 1440;
  const hours24 = Math.floor(wrapped / 60);
  const minutes = wrapped % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  return `${String(hours12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`;
}

export function formatTimeFromDate(date = new Date()) {
  return format(date, 'hh:mm a');
}

export function nowInMinutes(date = new Date()) {
  return date.getHours() * 60 + date.getMinutes();
}

/** "1h 30m", "6h 00m", "45m", "0m". */
export function formatDuration(totalMinutes) {
  const rounded = Math.max(0, Math.round(Number(totalMinutes) || 0));
  if (rounded < 60) return `${rounded}m`;
  const hours = Math.floor(rounded / 60);
  const minutes = rounded % 60;
  return `${hours}h ${String(minutes).padStart(2, '0')}m`;
}

/** Compact duration for helper copy: "2 hrs", "1 hr", "45 min". */
export function formatBlockLength(totalMinutes) {
  const rounded = Math.max(0, Math.round(Number(totalMinutes) || 0));
  if (rounded === 0) return '0 min';
  if (rounded < 60) return `${rounded} min`;
  if (rounded % 60 === 0) {
    const hours = rounded / 60;
    return `${hours} hr${hours === 1 ? '' : 's'}`;
  }
  return formatDuration(rounded);
}

/** Stopwatch display: "24:59" or "1:29:59" beyond an hour. */
export function formatTimer(totalSeconds) {
  const safe = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function getGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function getFirstName(name = '') {
  const trimmed = String(name).trim();
  if (!trimmed) return 'there';
  return trimmed.split(/\s+/)[0];
}

export function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function classNames(...values) {
  return values.filter(Boolean).join(' ');
}

export function createId(prefix = 'id') {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}-${crypto.randomUUID()}`;
    }
  } catch {
    // Fall through to timestamp id.
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
