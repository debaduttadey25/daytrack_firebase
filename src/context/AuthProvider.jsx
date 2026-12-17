import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthContext } from './auth-context';
import { DEMO_ACCOUNT } from '../lib/constants';
import { createId } from '../lib/dateUtils';
import {
  STORAGE_KEYS,
  readSessionStorage,
  readStorage,
  removeSessionStorage,
  removeStorage,
  writeSessionStorage,
  writeStorage,
} from '../lib/storage';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PBKDF2_ITERATIONS = 120_000;
const SESSION_REMEMBER_MS = 30 * 24 * 60 * 60 * 1000;
const SESSION_SHORT_MS = 12 * 60 * 60 * 1000;

function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex) {
  const safe = String(hex || '');
  const bytes = new Uint8Array(Math.floor(safe.length / 2));
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = parseInt(safe.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

function generateSalt() {
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(bytes);
}

function fallbackHash(value) {
  // Only used when Web Crypto is unavailable (e.g. an insecure non-localhost origin).
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `fallback-${(hash >>> 0).toString(16)}`;
}

async function hashPassword(password, salt) {
  const payload = `${salt}:${password}`;

  if (globalThis.crypto?.subtle) {
    try {
      const encoder = new TextEncoder();
      const keyMaterial = await globalThis.crypto.subtle.importKey(
        'raw',
        encoder.encode(password),
        'PBKDF2',
        false,
        ['deriveBits'],
      );
      const bits = await globalThis.crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: hexToBytes(salt),
          iterations: PBKDF2_ITERATIONS,
          hash: 'SHA-256',
        },
        keyMaterial,
        256,
      );
      return bytesToHex(new Uint8Array(bits));
    } catch {
      return fallbackHash(payload);
    }
  }

  return fallbackHash(payload);
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function loadAccounts() {
  const stored = readStorage(STORAGE_KEYS.accounts, []);
  if (!Array.isArray(stored)) return [];
  return stored.filter(
    (account) =>
      account &&
      typeof account.id === 'string' &&
      typeof account.email === 'string' &&
      typeof account.passwordHash === 'string' &&
      typeof account.salt === 'string',
  );
}

function saveAccounts(accounts) {
  writeStorage(STORAGE_KEYS.accounts, accounts);
}

async function ensureDemoAccount() {
  const accounts = loadAccounts();
  const existing = accounts.find(
    (account) => normalizeEmail(account.email) === normalizeEmail(DEMO_ACCOUNT.email),
  );
  if (existing) return accounts;

  const salt = generateSalt();
  const passwordHash = await hashPassword(DEMO_ACCOUNT.password, salt);
  const demoAccount = {
    id: DEMO_ACCOUNT.id,
    name: DEMO_ACCOUNT.name,
    email: DEMO_ACCOUNT.email,
    role: DEMO_ACCOUNT.role,
    passwordHash,
    salt,
    createdAt: new Date().toISOString(),
  };
  const next = [...accounts, demoAccount];
  saveAccounts(next);
  return next;
}

function toPublicUser(account) {
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    role: account.role || 'Productivity Enthusiast',
    createdAt: account.createdAt || null,
  };
}

function clearSessions() {
  removeStorage(STORAGE_KEYS.session);
  removeSessionStorage(STORAGE_KEYS.session);
}

function persistSession(userId, remember) {
  clearSessions();
  const session = {
    userId,
    expiresAt: Date.now() + (remember ? SESSION_REMEMBER_MS : SESSION_SHORT_MS),
  };
  if (remember) writeStorage(STORAGE_KEYS.session, session);
  else writeSessionStorage(STORAGE_KEYS.session, session);
}

function readActiveSession() {
  const local = readStorage(STORAGE_KEYS.session, null);
  const temp = readSessionStorage(STORAGE_KEYS.session, null);
  const session = local || temp;
  if (!session || typeof session !== 'object') return null;
  if (!session.userId || typeof session.expiresAt !== 'number' || session.expiresAt <= Date.now()) {
    clearSessions();
    return null;
  }
  return session;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;

    async function bootstrap() {
      try {
        const accounts = await ensureDemoAccount();
        const session = readActiveSession();
        const account = session ? accounts.find((item) => item.id === session.userId) : null;
        if (!account) clearSessions();
        if (mountedRef.current) setUser(account ? toPublicUser(account) : null);
      } catch {
        if (mountedRef.current) setUser(null);
      } finally {
        if (mountedRef.current) setLoading(false);
      }
    }

    bootstrap();

    return () => {
      mountedRef.current = false;
    };
  }, []);

  const login = useCallback(async (email, password, remember = true) => {
    const normalized = normalizeEmail(email);
    if (!EMAIL_PATTERN.test(normalized)) throw new Error('Enter a valid email address.');
    if (!password) throw new Error('Enter your password.');

    const accounts = await ensureDemoAccount();
    const account = accounts.find((item) => normalizeEmail(item.email) === normalized);
    const invalidMessage = 'Incorrect email or password. Check your details and try again.';
    if (!account) throw new Error(invalidMessage);

    const passwordHash = await hashPassword(password, account.salt);
    if (passwordHash !== account.passwordHash) throw new Error(invalidMessage);

    persistSession(account.id, remember);
    const nextUser = toPublicUser(account);
    setUser(nextUser);
    return nextUser;
  }, []);

  const register = useCallback(async ({ name, email, password, role }) => {
    const cleanName = String(name || '').trim();
    const normalized = normalizeEmail(email);

    if (cleanName.length < 2) throw new Error('Enter your full name.');
    if (!EMAIL_PATTERN.test(normalized)) throw new Error('Enter a valid email address.');
    if (String(password || '').length < 8) throw new Error('Password must be at least 8 characters.');
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      throw new Error('Password must include at least one letter and one number.');
    }

    const accounts = await ensureDemoAccount();
    if (accounts.some((account) => normalizeEmail(account.email) === normalized)) {
      throw new Error('An account with this email already exists. Try signing in instead.');
    }

    const salt = generateSalt();
    const passwordHash = await hashPassword(password, salt);
    const account = {
      id: createId('user'),
      name: cleanName,
      email: normalized,
      role: String(role || '').trim() || 'Productivity Enthusiast',
      passwordHash,
      salt,
      createdAt: new Date().toISOString(),
    };

    saveAccounts([...accounts, account]);
    persistSession(account.id, true);
    const nextUser = toPublicUser(account);
    setUser(nextUser);
    return nextUser;
  }, []);

  const updateProfile = useCallback(async (patch) => {
    if (!user) throw new Error('You must be signed in to update your profile.');
    const accounts = loadAccounts();
    const index = accounts.findIndex((account) => account.id === user.id);
    if (index === -1) throw new Error('Account not found on this device.');

    const cleanName = patch.name !== undefined ? String(patch.name).trim() : accounts[index].name;
    const cleanRole = patch.role !== undefined ? String(patch.role).trim() : accounts[index].role;
    if (cleanName.length < 2) throw new Error('Name must be at least 2 characters.');
    if (cleanRole.length > 60) throw new Error('Role must be 60 characters or fewer.');

    const updated = {
      ...accounts[index],
      name: cleanName,
      role: cleanRole || 'Productivity Enthusiast',
    };
    const nextAccounts = [...accounts];
    nextAccounts[index] = updated;
    saveAccounts(nextAccounts);

    const nextUser = toPublicUser(updated);
    setUser(nextUser);
    return nextUser;
  }, [user]);

  const logout = useCallback(() => {
    clearSessions();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      updateProfile,
    }),
    [user, loading, login, register, logout, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
