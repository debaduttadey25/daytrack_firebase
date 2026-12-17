import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { TimerContext } from './timer-context';
import { useAppData } from './data-context';
import { useAuth } from './auth-context';
import { clamp, formatDuration } from '../lib/dateUtils';
import { BLOCK_CATEGORIES } from '../lib/constants';
import { getTimerStorageKey, readStorage, writeStorage } from '../lib/storage';

const MODE_DEFAULTS = { focus: 45, break: 5 };

const DEFAULT_TIMER = {
  mode: 'focus',
  durationMin: 45,
  remainingSec: 45 * 60,
  running: false,
  endsAt: null,
  label: 'Deep work session',
  category: 'Deep Work',
  goalId: '',
};

function loadTimer(storageKey) {
  const stored = readStorage(storageKey, null);
  if (!stored || typeof stored !== 'object') return { ...DEFAULT_TIMER };

  const mode = stored.mode === 'break' ? 'break' : 'focus';
  const durationMin = clamp(Math.round(Number(stored.durationMin) || MODE_DEFAULTS[mode]), 1, 180);
  const totalSec = durationMin * 60;
  const hasDeadline = typeof stored.endsAt === 'number' && Number.isFinite(stored.endsAt);
  const running = Boolean(stored.running) && hasDeadline;

  const rawRemaining =
    typeof stored.remainingSec === 'number' && Number.isFinite(stored.remainingSec)
      ? stored.remainingSec
      : totalSec;
  let remainingSec = clamp(Math.round(rawRemaining), 0, totalSec);
  if (running) {
    remainingSec = clamp(Math.ceil((stored.endsAt - Date.now()) / 1000), 0, totalSec);
  }

  return {
    mode,
    durationMin,
    remainingSec,
    running,
    endsAt: running ? stored.endsAt : null,
    label: typeof stored.label === 'string' && stored.label.trim() ? stored.label.slice(0, 120) : DEFAULT_TIMER.label,
    category: BLOCK_CATEGORIES.includes(stored.category) ? stored.category : 'Deep Work',
    goalId: typeof stored.goalId === 'string' ? stored.goalId : '',
  };
}

export function TimerProvider({ children }) {
  const { addFocusSession } = useAppData();
  const { user } = useAuth();
  const storageKey = getTimerStorageKey(user?.id);
  const [timer, setTimer] = useState(() => loadTimer(storageKey));
  const finishedRef = useRef(null);

  useEffect(() => {
    writeStorage(storageKey, timer);
  }, [storageKey, timer]);

  useEffect(() => {
    if (!timer.running || !timer.endsAt) return undefined;

    const deadline = timer.endsAt;

    const finish = () => {
      if (finishedRef.current === deadline) return;
      finishedRef.current = deadline;

      setTimer((current) =>
        current.endsAt === deadline
          ? { ...current, running: false, remainingSec: 0, endsAt: null }
          : current,
      );

      if (timer.mode === 'focus') {
        addFocusSession({
          minutes: timer.durationMin,
          label: timer.label,
          category: timer.category,
          goalId: timer.goalId || null,
        });
        toast.success(`Focus session complete — ${formatDuration(timer.durationMin)} logged`);
      } else {
        toast.success('Break complete. Ready for another focus session?');
      }
    };

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      if (remaining <= 0) {
        finish();
        return;
      }
      setTimer((current) =>
        current.running && current.endsAt === deadline
          ? { ...current, remainingSec: Math.min(remaining, current.durationMin * 60) }
          : current,
      );
    };

    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [
    timer.running,
    timer.endsAt,
    timer.mode,
    timer.durationMin,
    timer.label,
    timer.category,
    timer.goalId,
    addFocusSession,
  ]);

  const start = useCallback(() => {
    finishedRef.current = null;
    setTimer((previous) => {
      if (previous.running) return previous;
      const totalSec = previous.durationMin * 60;
      const remaining = previous.remainingSec > 0 ? previous.remainingSec : totalSec;
      return {
        ...previous,
        remainingSec: remaining,
        running: true,
        endsAt: Date.now() + remaining * 1000,
      };
    });
  }, []);

  const pause = useCallback(() => {
    setTimer((previous) => {
      if (!previous.running) return previous;
      const remaining = previous.endsAt
        ? Math.max(0, Math.ceil((previous.endsAt - Date.now()) / 1000))
        : previous.remainingSec;
      return { ...previous, running: false, remainingSec: remaining, endsAt: null };
    });
  }, []);

  const reset = useCallback(() => {
    finishedRef.current = null;
    setTimer((previous) => ({
      ...previous,
      running: false,
      remainingSec: previous.durationMin * 60,
      endsAt: null,
    }));
  }, []);

  const setMode = useCallback((mode) => {
    if (mode !== 'focus' && mode !== 'break') return;
    finishedRef.current = null;
    setTimer((previous) => {
      if (previous.running || previous.mode === mode) return previous;
      const durationMin = MODE_DEFAULTS[mode];
      return {
        ...previous,
        mode,
        durationMin,
        remainingSec: durationMin * 60,
        running: false,
        endsAt: null,
      };
    });
  }, []);

  const setDuration = useCallback((minutes) => {
    const safeMinutes = clamp(Math.round(Number(minutes) || 0), 1, 180);
    finishedRef.current = null;
    setTimer((previous) => {
      if (previous.running) return previous;
      return {
        ...previous,
        durationMin: safeMinutes,
        remainingSec: safeMinutes * 60,
        running: false,
        endsAt: null,
      };
    });
  }, []);

  const updateDetails = useCallback((patch) => {
    setTimer((previous) => {
      if (previous.running) return previous;
      const next = { ...previous };
      if (patch.label !== undefined) {
        next.label = String(patch.label).slice(0, 120);
      }
      if (patch.category !== undefined && BLOCK_CATEGORIES.includes(patch.category)) {
        next.category = patch.category;
      }
      if (patch.goalId !== undefined) {
        next.goalId = String(patch.goalId || '');
      }
      return next;
    });
  }, []);

  const totalSec = timer.durationMin * 60;
  const elapsedSec = clamp(totalSec - timer.remainingSec, 0, totalSec);
  const progress = totalSec > 0 ? (elapsedSec / totalSec) * 100 : 0;

  const value = useMemo(
    () => ({
      ...timer,
      totalSec,
      progress,
      canConfigure: !timer.running,
      start,
      pause,
      reset,
      setMode,
      setDuration,
      updateDetails,
    }),
    [timer, totalSec, progress, start, pause, reset, setMode, setDuration, updateDetails],
  );

  return <TimerContext.Provider value={value}>{children}</TimerContext.Provider>;
}
