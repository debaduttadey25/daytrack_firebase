import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { DataContext } from './data-context';
import { useAuth } from './auth-context';
import { db } from '../firebase';
import {
  AI_CHAT_DAILY_FREE_LIMIT,
  BLOCK_CATEGORIES,
  DATA_VERSION,
  DEFAULT_SETTINGS,
  GOAL_CATEGORIES,
  PRIORITIES,
  isDemoAccountEmail,
} from '../lib/constants';
import { clamp, createId, formatTime12, fromDateKey, toDateKey } from '../lib/dateUtils';
import { describeFirestoreError } from '../lib/firebaseErrors';
import {
  buildNotifications,
  computeDayMetrics,
  findOverlap,
  getBlockEndTime,
  getScoreBand,
  getTodayBlocks,
  getTodayGoals,
  getWeeklySeries,
  validateBlockWindow,
} from '../lib/metrics';
import { createEmptyData, createSeedData } from '../lib/seed';

const VALID_BLOCK_STATUSES = ['completed', 'in-progress', 'upcoming', 'missed'];
const MAX_TEXT = 2000;
const SAVE_DEBOUNCE_MS = 250;

// Earlier builds wrote the demo workspace into every new account. Detect that
// untouched legacy sample once so existing accounts move to a clean workspace
// while preserving any workspace the user has genuinely edited.
const LEGACY_GOAL_IDS = [
  'goal-1',
  'goal-2',
  'goal-3',
  'goal-4',
  'goal-5',
  'goal-6',
  'goal-7',
  'goal-8',
];
const LEGACY_BLOCK_IDS = [
  'block-1',
  'block-2',
  'block-3',
  'block-4',
  'block-5',
  'block-6',
  'block-7',
  'block-8',
  'block-9',
  'block-10',
];
const LEGACY_FOCUS_IDS = ['focus-1', 'focus-2', 'focus-3', 'focus-4'];

function cleanText(value, max = 280) {
  return String(value ?? '').trim().slice(0, max);
}

function workspaceDocRef(userId) {
  return doc(db, 'users', userId, 'workspace', 'main');
}

function sanitizeGoal(goal, fallbackDate) {
  return {
    id: String(goal.id),
    title: cleanText(goal.title, 120) || 'Untitled goal',
    description: cleanText(goal.description, 500),
    category: cleanText(goal.category, 40) || 'Development',
    priority: PRIORITIES.includes(goal.priority) ? goal.priority : 'Medium',
    date: /^\d{4}-\d{2}-\d{2}$/.test(goal.date) ? goal.date : fallbackDate,
    startTime: /^\d{2}:\d{2}$/.test(goal.startTime || '') ? goal.startTime : '',
    durationMin: clamp(Number(goal.durationMin) || 60, 15, 720),
    notes: cleanText(goal.notes, 1000),
    completed: Boolean(goal.completed),
    completedAt: goal.completedAt || null,
    createdAt: goal.createdAt || new Date().toISOString(),
  };
}

function sanitizeBlock(block, fallbackDate) {
  const durationMin = clamp(Number(block.durationMin) || 60, 15, 720);
  const status = VALID_BLOCK_STATUSES.includes(block.status) ? block.status : 'upcoming';
  const rawActual = Number(block.actualMin);
  let actualMin = 0;
  if (status !== 'upcoming') {
    if (Number.isFinite(rawActual) && block.actualMin !== null && block.actualMin !== '') {
      actualMin = clamp(rawActual, 0, durationMin);
    } else if (status === 'completed') {
      actualMin = durationMin;
    }
  }
  return {
    id: String(block.id),
    title: cleanText(block.title, 120) || 'Untitled block',
    category: BLOCK_CATEGORIES.includes(block.category)
      ? block.category
      : cleanText(block.category, 40) || 'Deep Work',
    date: /^\d{4}-\d{2}-\d{2}$/.test(block.date) ? block.date : fallbackDate,
    startTime: /^\d{2}:\d{2}$/.test(block.startTime || '') ? block.startTime : '09:00',
    durationMin,
    status,
    actualMin,
    notes: cleanText(block.notes, 1000),
    createdAt: block.createdAt || new Date().toISOString(),
  };
}

function sanitizeAiChat(chat) {
  const messages = Array.isArray(chat.messages)
    ? chat.messages
        .slice(0, 40)
        .map((message) => ({
          role: message?.role === 'assistant' ? 'assistant' : 'user',
          text: cleanText(message?.text, 4000),
        }))
        .filter((message) => message.text)
    : [];

  return {
    id: String(chat.id),
    date: /^\d{4}-\d{2}-\d{2}$/.test(chat.date || '') ? chat.date : toDateKey(),
    blockId: chat.blockId ? String(chat.blockId) : null,
    blockTitle: cleanText(chat.blockTitle, 120) || 'AI chat',
    blockMeta: cleanText(chat.blockMeta, 240),
    messages,
    createdAt: chat.createdAt || new Date().toISOString(),
  };
}

function sanitizeSession(session, fallbackDate) {
  return {
    id: String(session.id),
    date: /^\d{4}-\d{2}-\d{2}$/.test(session.date) ? session.date : fallbackDate,
    label: cleanText(session.label, 120) || 'Focus session',
    category: cleanText(session.category, 40) || 'Deep Work',
    minutes: clamp(Math.round(Number(session.minutes) || 0), 1, 720),
    goalId: session.goalId || null,
    completedAt: session.completedAt || new Date().toISOString(),
  };
}

function normalizeData(raw) {
  if (!raw || typeof raw !== 'object' || raw.version !== DATA_VERSION) return createEmptyData();

  const fallbackDate = raw.meta?.seedDate || toDateKey();
  const goals = Array.isArray(raw.goals)
    ? raw.goals
        .filter((goal) => goal && goal.id && goal.date)
        .map((goal) => sanitizeGoal(goal, fallbackDate))
    : [];
  const blocks = Array.isArray(raw.blocks)
    ? raw.blocks.filter((block) => block && block.id).map((block) => sanitizeBlock(block, fallbackDate))
    : [];
  const focusSessions = Array.isArray(raw.focusSessions)
    ? raw.focusSessions
        .filter((session) => session && session.id)
        .map((session) => sanitizeSession(session, fallbackDate))
    : [];
  const aiChats = Array.isArray(raw.aiChats)
    ? raw.aiChats
        .filter((chat) => chat && chat.id)
        .map((chat) => sanitizeAiChat(chat))
        .filter((chat) => chat.messages.length > 0)
    : [];

  return {
    version: DATA_VERSION,
    goals,
    blocks,
    focusSessions,
    aiChats,
    reflections: raw.reflections && typeof raw.reflections === 'object' ? raw.reflections : {},
    history: raw.history && typeof raw.history === 'object' ? raw.history : {},
    settings: {
      ...DEFAULT_SETTINGS,
      ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}),
    },
    readNotificationIds: Array.isArray(raw.readNotificationIds)
      ? raw.readNotificationIds.filter((id) => typeof id === 'string')
      : [],
    meta:
      raw.meta && typeof raw.meta === 'object'
        ? raw.meta
        : { createdAt: new Date().toISOString(), seedDate: toDateKey(), sample: false },
  };
}

function hasExactIds(items, expectedIds) {
  if (!Array.isArray(items) || items.length !== expectedIds.length) return false;
  const ids = new Set(items.map((item) => item?.id));
  return expectedIds.every((id) => ids.has(id));
}

function isUntouchedLegacySample(raw) {
  if (!raw || typeof raw !== 'object') return false;
  if (raw.meta?.sample !== undefined) return false;
  return (
    hasExactIds(raw.goals, LEGACY_GOAL_IDS) &&
    hasExactIds(raw.blocks, LEGACY_BLOCK_IDS) &&
    hasExactIds(raw.focusSessions, LEGACY_FOCUS_IDS) &&
    Object.keys(raw.reflections || {}).length === 1 &&
    Object.keys(raw.history || {}).length > 0 &&
    (raw.readNotificationIds?.length ?? 0) === 0
  );
}

function serializeData(data, updatedAt = Date.now()) {
  return { ...data, updatedAt };
}

export function DataProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id || null;
  const demoAccount = isDemoAccountEmail(user?.email);

  const [data, setData] = useState(() => createEmptyData());
  const [todayKey, setTodayKey] = useState(() => toDateKey());
  const [hydratedUid, setHydratedUid] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [retryToken, setRetryToken] = useState(0);

  const dataRef = useRef(data);
  const activeUidRef = useRef(null);
  const previousUidRef = useRef(null);
  const dirtyRef = useRef(false);
  const pendingSaveRef = useRef(null);
  const saveTimerRef = useRef(null);
  const changeVersionRef = useRef(0);
  const inFlightRef = useRef(0);

  const clearSaveTimer = useCallback(() => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
  }, []);

  const flushSave = useCallback(() => {
    clearSaveTimer();
    const next = pendingSaveRef.current;
    const uid = activeUidRef.current;
    if (!next || !uid) return;

    pendingSaveRef.current = null;
    const version = changeVersionRef.current;
    const payload = serializeData(next);
    inFlightRef.current += 1;

    setDoc(workspaceDocRef(uid), payload)
      .then(() => {
        inFlightRef.current = Math.max(0, inFlightRef.current - 1);
        if (activeUidRef.current !== uid) return;
        if (version !== changeVersionRef.current) return;
        dirtyRef.current = false;
        setSyncing(false);
        setSaveError(null);
        setLastSyncedAt(new Date().toISOString());
      })
      .catch((error) => {
        inFlightRef.current = Math.max(0, inFlightRef.current - 1);
        if (activeUidRef.current !== uid) return;
        if (version !== changeVersionRef.current) return;
        dirtyRef.current = false;
        setSyncing(false);
        const message = describeFirestoreError(
          error,
          'Could not save your workspace to Cloud Firestore. Check your connection and try again.',
        );
        setSaveError({ uid, message });
        toast.error(message);
      });
  }, [clearSaveTimer]);

  const scheduleSave = useCallback(
    (next) => {
      const uid = activeUidRef.current;
      if (!uid) return;
      changeVersionRef.current += 1;
      dirtyRef.current = true;
      pendingSaveRef.current = next;
      setSyncing(true);
      clearSaveTimer();
      saveTimerRef.current = window.setTimeout(flushSave, SAVE_DEBOUNCE_MS);
    },
    [clearSaveTimer, flushSave],
  );

  const commit = useCallback(
    (updater) => {
      const previous = dataRef.current;
      const next = typeof updater === 'function' ? updater(previous) : updater;
      dataRef.current = next;
      setData(next);
      scheduleSave(next);
      return next;
    },
    [scheduleSave],
  );

  /* --------------------------- Cloud Firestore sync ---------------------- */

  useEffect(() => {
    const userChanged = previousUidRef.current !== userId;
    activeUidRef.current = userId;

    if (userChanged) {
      previousUidRef.current = userId;
      changeVersionRef.current += 1;
      dirtyRef.current = false;
      pendingSaveRef.current = null;
      inFlightRef.current = 0;
      clearSaveTimer();
    }

    if (!userId) return undefined;

    let cancelled = false;
    let seeded = false;
    let hydrated = false;

    const applyRemote = (raw) => {
      const normalized = normalizeData(raw);
      if (JSON.stringify(normalized) === JSON.stringify(dataRef.current)) return;
      dataRef.current = normalized;
      setData(normalized);
    };

    const writeInitialWorkspace = (initial) => {
      dataRef.current = initial;
      setData(initial);
      hydrated = true;
      setHydratedUid(userId);
      setLoadError(null);
      setSyncing(true);

      const version = changeVersionRef.current;
      inFlightRef.current += 1;
      setDoc(workspaceDocRef(userId), serializeData(initial))
        .then(() => {
          inFlightRef.current = Math.max(0, inFlightRef.current - 1);
          if (cancelled || activeUidRef.current !== userId) return;
          if (version !== changeVersionRef.current) return;
          setSyncing(false);
          setLastSyncedAt(new Date().toISOString());
        })
        .catch((error) => {
          inFlightRef.current = Math.max(0, inFlightRef.current - 1);
          if (cancelled || activeUidRef.current !== userId) return;
          const message = describeFirestoreError(
            error,
            'Could not initialize your workspace in Cloud Firestore. Check your connection and try again.',
          );
          setSyncing(false);
          setLoadError({ uid: userId, message });
        });
    };

    const unsubscribe = onSnapshot(
      workspaceDocRef(userId),
      { includeMetadataChanges: true },
      (snapshot) => {
        if (cancelled || activeUidRef.current !== userId) return;

        // Local writes that have not reached the server yet always win until
        // they are acknowledged, so ignore optimistic/echo snapshots.
        if (snapshot.metadata.hasPendingWrites) {
          // A reload while offline replays queued writes from the local cache;
          // hydrate from that cached copy instead of waiting for the server.
          if (!hydrated && snapshot.exists()) {
            hydrated = true;
            applyRemote(snapshot.data());
            setHydratedUid(userId);
            setLoadError(null);
            setSyncing(true);
          }
          return;
        }
        if (dirtyRef.current || pendingSaveRef.current !== null) return;

        if (snapshot.exists()) {
          const raw = snapshot.data();
          if (isUntouchedLegacySample(raw)) {
            writeInitialWorkspace(demoAccount ? createSeedData() : createEmptyData());
            return;
          }

          hydrated = true;
          applyRemote(raw);
          setHydratedUid(userId);
          setLoadError(null);
          setSyncing(false);
          setLastSyncedAt(
            typeof raw.updatedAt === 'number'
              ? new Date(raw.updatedAt).toISOString()
              : new Date().toISOString(),
          );
        } else if (!seeded) {
          seeded = true;
          // New accounts start with an empty workspace; only the shared demo
          // account receives sample data.
          writeInitialWorkspace(demoAccount ? createSeedData() : createEmptyData());
        }
      },
      (error) => {
        if (cancelled || activeUidRef.current !== userId) return;
        const message = describeFirestoreError(
          error,
          'Could not load your workspace from Cloud Firestore. Check your connection and try again.',
        );
        setLoadError({ uid: userId, message });
      },
    );

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [userId, retryToken, clearSaveTimer, demoAccount]);

  // Refresh the logical "today" if the app stays open across midnight.
  useEffect(() => {
    const interval = window.setInterval(() => {
      setTodayKey((previous) => {
        const next = toDateKey();
        return previous === next ? previous : next;
      });
    }, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  // Flush any debounced save when the page is hidden or closed.
  useEffect(() => {
    const handleHide = () => {
      if (pendingSaveRef.current) flushSave();
    };
    window.addEventListener('pagehide', handleHide);
    document.addEventListener('visibilitychange', handleHide);
    return () => {
      window.removeEventListener('pagehide', handleHide);
      document.removeEventListener('visibilitychange', handleHide);
    };
  }, [flushSave]);

  const retrySync = useCallback(() => {
    setLoadError(null);
    setSaveError(null);
    setRetryToken((value) => value + 1);
  }, []);

  /* ------------------------------- Goals -------------------------------- */

  const addGoal = useCallback(
    (input) => {
      const title = cleanText(input.title, 120);
      if (!title) throw new Error('Goal title is required.');
      const durationMin = clamp(Number(input.durationMin) || 60, 15, 720);
      const nowIso = new Date().toISOString();

      return commit((previous) => {
        const goal = {
          id: createId('goal'),
          title,
          description: cleanText(input.description, 500),
          category: GOAL_CATEGORIES.includes(input.category) ? input.category : 'Development',
          priority: PRIORITIES.includes(input.priority) ? input.priority : 'Medium',
          date: /^\d{4}-\d{2}-\d{2}$/.test(input.date || '') ? input.date : todayKey,
          startTime: /^\d{2}:\d{2}$/.test(input.startTime || '') ? input.startTime : '',
          durationMin,
          notes: cleanText(input.notes, MAX_TEXT),
          completed: false,
          completedAt: null,
          createdAt: nowIso,
        };
        return { ...previous, goals: [goal, ...previous.goals] };
      });
    },
    [commit, todayKey],
  );

  const updateGoal = useCallback(
    (id, patch) => {
      const title = cleanText(patch.title, 120);
      if (!title) throw new Error('Goal title is required.');
      const durationMin = clamp(Number(patch.durationMin) || 60, 15, 720);

      return commit((previous) => ({
        ...previous,
        goals: previous.goals.map((goal) =>
          goal.id === id
            ? {
                ...goal,
                title,
                description: cleanText(patch.description, 500),
                category: GOAL_CATEGORIES.includes(patch.category) ? patch.category : goal.category,
                priority: PRIORITIES.includes(patch.priority) ? patch.priority : goal.priority,
                date: /^\d{4}-\d{2}-\d{2}$/.test(patch.date || '') ? patch.date : goal.date,
                startTime: /^\d{2}:\d{2}$/.test(patch.startTime || '') ? patch.startTime : '',
                durationMin,
                notes: cleanText(patch.notes, MAX_TEXT),
              }
            : goal,
        ),
      }));
    },
    [commit],
  );

  const toggleGoal = useCallback(
    (id) => {
      return commit((previous) => ({
        ...previous,
        goals: previous.goals.map((goal) => {
          if (goal.id !== id) return goal;
          const nextCompleted = !goal.completed;
          return {
            ...goal,
            completed: nextCompleted,
            completedAt: nextCompleted ? new Date().toISOString() : null,
          };
        }),
      }));
    },
    [commit],
  );

  const deleteGoal = useCallback(
    (id) => {
      return commit((previous) => ({
        ...previous,
        goals: previous.goals.filter((goal) => goal.id !== id),
        focusSessions: previous.focusSessions.map((session) =>
          session.goalId === id ? { ...session, goalId: null } : session,
        ),
      }));
    },
    [commit],
  );

  /* ------------------------------ Focus timer ---------------------------- */

  const addFocusSession = useCallback(
    (input) => {
      const minutes = clamp(Math.round(Number(input.minutes) || 0), 1, 720);
      const nowIso = new Date().toISOString();
      return commit((previous) => {
        const session = {
          id: createId('focus'),
          date: /^\d{4}-\d{2}-\d{2}$/.test(input.date || '') ? input.date : todayKey,
          label: cleanText(input.label, 120) || 'Focus session',
          category: BLOCK_CATEGORIES.includes(input.category) ? input.category : 'Deep Work',
          minutes,
          goalId: input.goalId || null,
          completedAt: nowIso,
        };
        return { ...previous, focusSessions: [session, ...previous.focusSessions] };
      });
    },
    [commit, todayKey],
  );

  /* ------------------------------- Blocks -------------------------------- */

  const addBlock = useCallback(
    (input) => {
      return commit((previous) => {
        const date = /^\d{4}-\d{2}-\d{2}$/.test(input.date || '') ? input.date : todayKey;
        const durationMin = clamp(Number(input.durationMin) || 60, 15, 480);
        const startTime = /^\d{2}:\d{2}$/.test(input.startTime || '') ? input.startTime : '09:00';
        const windowError = validateBlockWindow(startTime, durationMin);
        if (windowError) throw new Error(windowError);

        const candidate = {
          id: createId('block'),
          title: cleanText(input.title, 120),
          category: BLOCK_CATEGORIES.includes(input.category) ? input.category : 'Deep Work',
          date,
          startTime,
          durationMin,
          status: 'upcoming',
          actualMin: 0,
          notes: cleanText(input.notes, MAX_TEXT),
          createdAt: new Date().toISOString(),
        };
        if (!candidate.title) throw new Error('Activity title is required.');

        const conflict = findOverlap(previous.blocks, candidate);
        if (conflict) {
          throw new Error(
            `This block overlaps "${conflict.title}" (${formatTime12(conflict.startTime)} – ${formatTime12(getBlockEndTime(conflict))}). Choose another time.`,
          );
        }

        return { ...previous, blocks: [...previous.blocks, candidate] };
      });
    },
    [commit, todayKey],
  );

  const updateBlock = useCallback(
    (id, patch) => {
      return commit((previous) => {
        const existing = previous.blocks.find((block) => block.id === id);
        if (!existing) throw new Error('This time block no longer exists.');

        const durationMin = clamp(Number(patch.durationMin ?? existing.durationMin) || 60, 15, 480);
        const startTime = /^\d{2}:\d{2}$/.test(patch.startTime || '')
          ? patch.startTime
          : existing.startTime;
        const windowError = validateBlockWindow(startTime, durationMin);
        if (windowError) throw new Error(windowError);

        const title = patch.title !== undefined ? cleanText(patch.title, 120) : existing.title;
        if (!title) throw new Error('Activity title is required.');

        const candidate = {
          ...existing,
          title,
          category: BLOCK_CATEGORIES.includes(patch.category) ? patch.category : existing.category,
          startTime,
          durationMin,
          notes: patch.notes !== undefined ? cleanText(patch.notes, MAX_TEXT) : existing.notes,
        };

        const conflict = findOverlap(previous.blocks, candidate);
        if (conflict) {
          throw new Error(
            `This block overlaps "${conflict.title}" (${formatTime12(conflict.startTime)} – ${formatTime12(getBlockEndTime(conflict))}). Choose another time.`,
          );
        }

        const nextActual =
          existing.status === 'completed'
            ? durationMin
            : clamp(Number(existing.actualMin) || 0, 0, durationMin);

        candidate.actualMin = nextActual;
        return {
          ...previous,
          blocks: previous.blocks.map((block) => (block.id === id ? candidate : block)),
        };
      });
    },
    [commit],
  );

  const toggleBlock = useCallback(
    (id) => {
      return commit((previous) => ({
        ...previous,
        blocks: previous.blocks.map((block) => {
          if (block.id !== id) return block;
          if (block.status === 'completed') {
            return { ...block, status: 'upcoming', actualMin: 0 };
          }
          return { ...block, status: 'completed', actualMin: block.durationMin };
        }),
      }));
    },
    [commit],
  );

  const moveBlock = useCallback(
    (id, startTime) => updateBlock(id, { startTime }),
    [updateBlock],
  );

  const deleteBlock = useCallback(
    (id) => {
      return commit((previous) => ({
        ...previous,
        blocks: previous.blocks.filter((block) => block.id !== id),
      }));
    },
    [commit],
  );

  /* ------------------------------- AI chats ------------------------------ */

  const saveAiChat = useCallback(
    (input) => {
      const messages = Array.isArray(input?.messages)
        ? input.messages
            .slice(0, 40)
            .map((message) => ({
              role: message?.role === 'assistant' ? 'assistant' : 'user',
              text: cleanText(message?.text, 4000),
            }))
            .filter((message) => message.text)
        : [];

      if (!messages.some((message) => message.role === 'assistant')) {
        throw new Error('Wait for the AI response before saving this chat.');
      }

      const next = commit((previous) => {
        const isPro = previous.settings?.plan === 'pro';
        const savedToday = (previous.aiChats || []).filter(
          (chat) => chat.date === todayKey,
        ).length;

        if (!isPro && savedToday >= AI_CHAT_DAILY_FREE_LIMIT) {
          throw new Error(
            `Free plan allows ${AI_CHAT_DAILY_FREE_LIMIT} saved AI chats per day. Upgrade to Pro for unlimited saved chats.`,
          );
        }

        const chat = {
          id: createId('ai'),
          date: todayKey,
          blockId: input?.blockId ? String(input.blockId) : null,
          blockTitle: cleanText(input?.blockTitle, 120) || 'AI chat',
          blockMeta: cleanText(input?.blockMeta, 240),
          messages,
          createdAt: new Date().toISOString(),
        };

        return {
          ...previous,
          aiChats: [chat, ...(previous.aiChats || [])],
        };
      });

      return next.aiChats[0];
    },
    [commit, todayKey],
  );

  const deleteAiChat = useCallback(
    (id) => {
      return commit((previous) => ({
        ...previous,
        aiChats: (previous.aiChats || []).filter((chat) => chat.id !== id),
      }));
    },
    [commit],
  );

  /* --------------------------- Reflections & settings -------------------- */

  const saveReflection = useCallback(
    (dateKey, reflection) => {
      return commit((previous) => ({
        ...previous,
        reflections: {
          ...previous.reflections,
          [dateKey]: {
            accomplish: cleanText(reflection.accomplish, MAX_TEXT),
            prevent: cleanText(reflection.prevent, MAX_TEXT),
            improve: cleanText(reflection.improve, MAX_TEXT),
            updatedAt: new Date().toISOString(),
          },
        },
      }));
    },
    [commit],
  );

  const updateSettings = useCallback(
    (patch) => {
      return commit((previous) => {
        const nextSettings = { ...previous.settings, ...patch };
        if (patch.dailyFocusTargetMin !== undefined) {
          nextSettings.dailyFocusTargetMin = clamp(
            Math.round(Number(patch.dailyFocusTargetMin) || 360),
            30,
            960,
          );
        }
        if (patch.notificationsEnabled !== undefined) {
          nextSettings.notificationsEnabled = Boolean(patch.notificationsEnabled);
        }
        if (patch.plan !== undefined) {
          nextSettings.plan = patch.plan === 'pro' ? 'pro' : 'free';
        }
        return { ...previous, settings: nextSettings };
      });
    },
    [commit],
  );

  const markNotificationsRead = useCallback(
    (ids) => {
      if (!Array.isArray(ids) || ids.length === 0) return undefined;
      return commit((previous) => ({
        ...previous,
        readNotificationIds: [...new Set([...(previous.readNotificationIds || []), ...ids])],
      }));
    },
    [commit],
  );

  const resetData = useCallback(() => {
    return commit(demoAccount ? createSeedData() : createEmptyData());
  }, [commit, demoAccount]);

  const generateReport = useCallback(() => {
    return commit((previous) => {
      const day = computeDayMetrics(previous, todayKey, { includeDelta: false });
      const band = getScoreBand(day.score);
      const report = {
        dateKey: todayKey,
        generatedAt: new Date().toISOString(),
        score: day.score,
        band: band.label,
        completionRate: day.completionRate,
        completedGoals: day.completedGoals,
        totalGoals: day.totalGoals,
        focusMinutes: day.focusMinutes,
        plannedMinutes: day.plannedMinutes,
        productiveMinutes: day.productiveMinutes,
        scheduleAdherence: day.scheduleAdherence,
        completedBlocks: day.completedBlockCount,
        totalBlocks: day.totalBlocks,
        missedBlocks: day.missedBlockCount,
      };
      return {
        ...previous,
        meta: { ...(previous.meta || {}), lastReport: report },
      };
    });
  }, [commit, todayKey]);

  /* ------------------------------ Derived state -------------------------- */

  const today = useMemo(() => fromDateKey(todayKey), [todayKey]);
  const metrics = useMemo(() => computeDayMetrics(data, todayKey), [data, todayKey]);
  const weeklySeries = useMemo(
    () => getWeeklySeries(data, todayKey, metrics),
    [data, todayKey, metrics],
  );
  const notifications = useMemo(() => buildNotifications(metrics), [metrics]);
  const unreadNotifications = useMemo(() => {
    const read = new Set(data.readNotificationIds || []);
    return notifications.filter((notification) => !read.has(notification.id));
  }, [notifications, data.readNotificationIds]);

  const loading = Boolean(userId) && hydratedUid !== userId;
  const activeLoadError = loadError && loadError.uid === userId ? loadError.message : null;
  const activeSaveError = saveError && saveError.uid === userId ? saveError.message : null;

  const value = useMemo(
    () => ({
      data,
      settings: data.settings || DEFAULT_SETTINGS,
      aiChats: Array.isArray(data.aiChats) ? data.aiChats : [],
      todayKey,
      today,
      metrics,
      weeklySeries,
      notifications,
      unreadNotifications,
      todayGoals: getTodayGoals(data, todayKey),
      todayBlocks: getTodayBlocks(data, todayKey),
      addGoal,
      updateGoal,
      toggleGoal,
      deleteGoal,
      addFocusSession,
      addBlock,
      updateBlock,
      toggleBlock,
      moveBlock,
      deleteBlock,
      saveAiChat,
      deleteAiChat,
      saveReflection,
      updateSettings,
      markNotificationsRead,
      resetData,
      generateReport,
      loading,
      loadError: activeLoadError,
      saveError: activeSaveError,
      syncing,
      lastSyncedAt,
      retrySync,
    }),
    [
      data,
      todayKey,
      today,
      metrics,
      weeklySeries,
      notifications,
      unreadNotifications,
      addGoal,
      updateGoal,
      toggleGoal,
      deleteGoal,
      addFocusSession,
      addBlock,
      updateBlock,
      toggleBlock,
      moveBlock,
      deleteBlock,
      saveAiChat,
      deleteAiChat,
      saveReflection,
      updateSettings,
      markNotificationsRead,
      resetData,
      generateReport,
      loading,
      activeLoadError,
      activeSaveError,
      syncing,
      lastSyncedAt,
      retrySync,
    ],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}
