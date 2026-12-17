import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile as updateFirebaseProfile,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { AuthContext } from './auth-context';
import { auth, db } from '../firebase';
import { DEMO_ACCOUNT } from '../lib/constants';
import {
  describeAuthError,
  describeFirestoreError,
  isInvalidCredentialError,
} from '../lib/firebaseErrors';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DEFAULT_ROLE = 'Productivity Enthusiast';

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function isDemoEmail(email) {
  return normalizeEmail(email) === normalizeEmail(DEMO_ACCOUNT.email);
}

function isDemoCredentials(email, password) {
  return isDemoEmail(email) && password === DEMO_ACCOUNT.password;
}

function userDocRef(uid) {
  return doc(db, 'users', uid);
}

function fallbackNameFor(firebaseUser) {
  if (isDemoEmail(firebaseUser.email)) return DEMO_ACCOUNT.name;
  const displayName = String(firebaseUser.displayName || '').trim();
  if (displayName) return displayName;
  const localPart = normalizeEmail(firebaseUser.email).split('@')[0];
  return localPart || 'DayTrack User';
}

function fallbackRoleFor(firebaseUser) {
  return isDemoEmail(firebaseUser.email) ? DEMO_ACCOUNT.role : DEFAULT_ROLE;
}

function toPublicUser(firebaseUser, profile) {
  return {
    id: firebaseUser.uid,
    name: String(profile?.name || fallbackNameFor(firebaseUser)).trim() || 'DayTrack User',
    email: normalizeEmail(firebaseUser.email || profile?.email || ''),
    role: String(profile?.role || fallbackRoleFor(firebaseUser)).trim() || DEFAULT_ROLE,
    createdAt: profile?.createdAt || null,
  };
}

function buildUserPayload(firebaseUser, profile) {
  const nowIso = new Date().toISOString();
  return {
    name: String(profile?.name || fallbackNameFor(firebaseUser)).trim() || 'DayTrack User',
    role: String(profile?.role || fallbackRoleFor(firebaseUser)).trim() || DEFAULT_ROLE,
    email: normalizeEmail(firebaseUser.email),
    createdAt: profile?.createdAt || nowIso,
    updatedAt: nowIso,
  };
}

/**
 * Read the user's profile document from Firestore. Creates it on first sign-in
 * (or when a registration profile is still pending), merging the fallback
 * Firebase Auth fields so the app can always boot even if the read fails.
 */
async function resolveUserProfile(firebaseUser, pendingProfile) {
  const ref = userDocRef(firebaseUser.uid);
  const pending =
    pendingProfile && pendingProfile.uid === firebaseUser.uid ? pendingProfile.data : null;

  let stored = null;
  let exists = false;
  try {
    const snapshot = await getDoc(ref);
    exists = snapshot.exists();
    if (exists) stored = snapshot.data();
  } catch (error) {
    console.warn('DayTrack could not read the user profile from Firestore.', error);
  }

  const merged = { ...(stored || {}), ...(pending || {}) };
  const profile = {
    name: merged.name || fallbackNameFor(firebaseUser),
    role: merged.role || fallbackRoleFor(firebaseUser),
    email: normalizeEmail(firebaseUser.email),
    createdAt: merged.createdAt || new Date().toISOString(),
  };

  if (!exists || pending) {
    const payload = buildUserPayload(firebaseUser, profile);
    try {
      await setDoc(ref, payload, { merge: true });
      profile.createdAt = payload.createdAt;
    } catch (error) {
      console.warn('DayTrack could not save the user profile to Firestore.', error);
    }
  }

  return toPublicUser(firebaseUser, profile);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const pendingProfileRef = useRef(null);
  const authEventRef = useRef(0);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      const eventId = ++authEventRef.current;

      if (!firebaseUser) {
        pendingProfileRef.current = null;
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        const nextUser = await resolveUserProfile(firebaseUser, pendingProfileRef.current);
        if (eventId !== authEventRef.current) return;
        if (pendingProfileRef.current?.uid === firebaseUser.uid) {
          pendingProfileRef.current = null;
        }
        setUser(nextUser);
      } catch (error) {
        if (eventId !== authEventRef.current) return;
        console.warn('DayTrack could not resolve the signed-in user.', error);
        setUser(toPublicUser(firebaseUser, null));
      } finally {
        if (eventId === authEventRef.current) setLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  const login = useCallback(async (email, password, remember = true) => {
    const normalized = normalizeEmail(email);
    if (!EMAIL_PATTERN.test(normalized)) throw new Error('Enter a valid email address.');
    if (!password) throw new Error('Enter your password.');

    try {
      await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);

      let credential;
      try {
        credential = await signInWithEmailAndPassword(auth, normalized, password);
      } catch (signInError) {
        // Self-heal the demo workspace: if the shared demo account has not been
        // provisioned in this Firebase project yet, create it on first use.
        if (isDemoCredentials(normalized, password) && isInvalidCredentialError(signInError)) {
          try {
            const createdAt = new Date().toISOString();
            const profileData = {
              name: DEMO_ACCOUNT.name,
              role: DEMO_ACCOUNT.role,
              email: normalizeEmail(DEMO_ACCOUNT.email),
              createdAt,
              updatedAt: createdAt,
            };
            credential = await createUserWithEmailAndPassword(
              auth,
              normalizeEmail(DEMO_ACCOUNT.email),
              DEMO_ACCOUNT.password,
            );
            pendingProfileRef.current = { uid: credential.user.uid, data: profileData };
            await updateFirebaseProfile(credential.user, { displayName: DEMO_ACCOUNT.name }).catch(
              () => {},
            );
            await setDoc(userDocRef(credential.user.uid), profileData, { merge: true }).catch(
              () => {},
            );
          } catch {
            throw signInError;
          }
        } else {
          throw signInError;
        }
      }

      const nextUser = await resolveUserProfile(credential.user, pendingProfileRef.current);
      setUser(nextUser);
      return nextUser;
    } catch (error) {
      throw new Error(describeAuthError(error), { cause: error });
    }
  }, []);

  const register = useCallback(async ({ name, email, password, role }) => {
    const cleanName = String(name || '').trim();
    const normalized = normalizeEmail(email);

    if (cleanName.length < 2) throw new Error('Enter your full name.');
    if (cleanName.length > 80) throw new Error('Keep your name under 80 characters.');
    if (!EMAIL_PATTERN.test(normalized)) throw new Error('Enter a valid email address.');
    if (String(password || '').length < 8) throw new Error('Password must be at least 8 characters.');
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      throw new Error('Password must include at least one letter and one number.');
    }

    const cleanRole = String(role || '').trim().slice(0, 60) || DEFAULT_ROLE;
    const createdAt = new Date().toISOString();
    const profileData = {
      name: cleanName,
      role: cleanRole,
      email: normalized,
      createdAt,
      updatedAt: createdAt,
    };

    try {
      await setPersistence(auth, browserLocalPersistence);
      const credential = await createUserWithEmailAndPassword(auth, normalized, password);
      pendingProfileRef.current = { uid: credential.user.uid, data: profileData };

      try {
        await updateFirebaseProfile(credential.user, { displayName: cleanName });
      } catch (error) {
        console.warn('DayTrack could not set the Firebase display name.', error);
      }

      try {
        await setDoc(userDocRef(credential.user.uid), profileData, { merge: true });
      } catch (error) {
        console.warn('DayTrack could not save the new profile to Firestore.', error);
      }

      const nextUser = toPublicUser(credential.user, profileData);
      setUser(nextUser);
      return nextUser;
    } catch (error) {
      throw new Error(describeAuthError(error), { cause: error });
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
    } catch (error) {
      throw new Error(describeAuthError(error), { cause: error });
    } finally {
      pendingProfileRef.current = null;
      setUser(null);
    }
  }, []);

  const updateProfile = useCallback(
    async (patch) => {
      const current = auth.currentUser;
      if (!current || !user) throw new Error('You must be signed in to update your profile.');

      const cleanName = patch.name !== undefined ? String(patch.name).trim() : user.name;
      const cleanRole = patch.role !== undefined ? String(patch.role).trim() : user.role;

      if (cleanName.length < 2) throw new Error('Name must be at least 2 characters.');
      if (cleanName.length > 80) throw new Error('Keep your name under 80 characters.');
      if (cleanRole.length > 60) throw new Error('Role must be 60 characters or fewer.');

      const payload = {
        name: cleanName,
        role: cleanRole || DEFAULT_ROLE,
        email: normalizeEmail(user.email),
        createdAt: user.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      try {
        await updateFirebaseProfile(current, { displayName: cleanName });
        await setDoc(userDocRef(current.uid), payload, { merge: true });
      } catch (error) {
        if (String(error?.code || '').startsWith('auth/')) {
          throw new Error(describeAuthError(error), { cause: error });
        }
        throw new Error(describeFirestoreError(error, 'Could not update your profile. Try again.'), {
          cause: error,
        });
      }

      const nextUser = { ...user, name: payload.name, role: payload.role };
      setUser(nextUser);
      return nextUser;
    },
    [user],
  );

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
