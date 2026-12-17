// Firebase bootstrap for DayTrack.
// The Firebase web config is public by design; override any value with
// VITE_FIREBASE_* environment variables (see .env.example).
import { getApp, getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyBtHN-y90EsqevaobxGFlmym578H9Tv5yE',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'daytrack-818ef.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'daytrack-818ef',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'daytrack-818ef.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '762110709533',
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID || '1:762110709533:web:3616c0f4c7af9e088c5bf4',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-P1Q42T3L3Z',
};

export const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);

let firestore;
try {
  firestore = initializeFirestore(firebaseApp, {
    // Offline persistence across reloads and tabs keeps the workspace usable
    // without a connection and syncs queued writes when back online.
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    ignoreUndefinedProperties: true,
  });
} catch {
  // Hot reload can call this twice for the same app; reuse the instance.
  firestore = getFirestore(firebaseApp);
}

export const db = firestore;

// Opt-in local development against the Firebase Emulator Suite:
// VITE_USE_FIREBASE_EMULATOR=true npm run start
if (import.meta.env.DEV && import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
