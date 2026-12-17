// Firebase bootstrap for DayTrack.
// Configuration is loaded from Vite environment variables (see .env.example).
// Never hardcode real keys here — create a local .env file instead.
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getToken, initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

const requiredConfig = {
  VITE_FIREBASE_API_KEY: firebaseConfig.apiKey,
  VITE_FIREBASE_AUTH_DOMAIN: firebaseConfig.authDomain,
  VITE_FIREBASE_PROJECT_ID: firebaseConfig.projectId,
  VITE_FIREBASE_STORAGE_BUCKET: firebaseConfig.storageBucket,
  VITE_FIREBASE_MESSAGING_SENDER_ID: firebaseConfig.messagingSenderId,
  VITE_FIREBASE_APP_ID: firebaseConfig.appId,
};

const missingConfig = Object.entries(requiredConfig)
  .filter(([, value]) => !value)
  .map(([name]) => name);

if (missingConfig.length > 0) {
  throw new Error(
    `Missing Firebase environment variables: ${missingConfig.join(', ')}. ` +
      'Copy .env.example to .env and fill in your Firebase web app config.',
  );
}

export const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// App Check protects Firebase AI Logic and other backend resources from abuse.
// Set VITE_FIREBASE_APP_CHECK_SITE_KEY after registering a reCAPTCHA Enterprise
// provider in Firebase Console -> App Check.
const appCheckSiteKey = import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY;
if (appCheckSiteKey) {
  if (import.meta.env.DEV && import.meta.env.VITE_APP_CHECK_DEBUG_TOKEN) {
    const debugToken = import.meta.env.VITE_APP_CHECK_DEBUG_TOKEN;
    // `true` asks the SDK to generate and log a random UUID debug token;
    // any other value is treated as an explicit token string.
    self.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken === 'true' ? true : debugToken;
  }
  const appCheck = initializeAppCheck(firebaseApp, {
    provider: new ReCaptchaEnterpriseProvider(appCheckSiteKey),
    isTokenAutoRefreshEnabled: true,
  });
  // Warm up the App Check token early so the first AI request does not pay the
  // reCAPTCHA script load + token exchange latency.
  void getToken(appCheck, false).catch(() => {});
}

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
