export const STORAGE_KEYS = Object.freeze({
  data: 'daytrack.data.v1',
  accounts: 'daytrack.accounts.v1',
  session: 'daytrack.session.v1',
  theme: 'daytrack.theme.v1',
  timer: 'daytrack.timer.v1',
  sidebar: 'daytrack.sidebar.v1',
  loginDraft: 'daytrack.login-draft.v1',
});

/** Scope the local focus-timer draft to the signed-in user. */
export function getTimerStorageKey(userId) {
  return userId ? `${STORAGE_KEYS.timer}.${userId}` : STORAGE_KEYS.timer;
}

/**
 * Safely read and parse a JSON value from localStorage.
 * Returns the fallback when storage is blocked, empty, or corrupted.
 */
export function readStorage(key, fallback = null) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

/**
 * Persist a JSON value to localStorage. Returns false when storage is full
 * or blocked so callers can degrade gracefully instead of crashing.
 */
export function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeStorage(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Storage may be unavailable (private mode, embedded webview, etc.)
  }
}

export function readSessionStorage(key, fallback = null) {
  try {
    const raw = window.sessionStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeSessionStorage(key, value) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeSessionStorage(key) {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore — storage is best effort.
  }
}
