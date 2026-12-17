const INVALID_CREDENTIAL_CODES = new Set([
  'auth/invalid-credential',
  'auth/invalid-login-credentials',
  'auth/wrong-password',
  'auth/user-not-found',
]);

export function isInvalidCredentialError(error) {
  return Boolean(error?.code && INVALID_CREDENTIAL_CODES.has(error.code));
}

export function describeAuthError(error) {
  switch (error?.code) {
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Check your details and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 8 characters with a letter and a number.';
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact support for help.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Check your connection and try again.';
    case 'auth/operation-not-allowed':
      return 'Email and password sign-in is not enabled for this Firebase project yet. Enable the Email/Password provider in the Firebase Console.';
    case 'auth/configuration-not-found':
      return 'Firebase Authentication is not set up for this project yet. Open the Firebase Console, start Authentication, and enable Email/Password.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in was cancelled. Please try again.';
    default:
      return error?.message || 'Something went wrong. Please try again.';
  }
}

export function describeFirestoreError(error, fallback = 'Cloud Firestore is unavailable right now.') {
  switch (error?.code) {
    case 'permission-denied':
      return 'You do not have permission to access this workspace. Make sure you are signed in and the Firestore security rules are deployed.';
    case 'unavailable':
      return 'Cloud Firestore is unreachable. Check your connection and try again.';
    case 'unauthenticated':
      return 'Your session has expired. Sign in again to reconnect to Cloud Firestore.';
    case 'failed-precondition':
      return 'Cloud Firestore could not be initialized. Check that the database exists and try again.';
    case 'resource-exhausted':
      return 'Your workspace is too large to save. Reset or trim old data and try again.';
    default:
      return fallback;
  }
}
