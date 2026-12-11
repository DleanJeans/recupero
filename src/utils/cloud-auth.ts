import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  type Auth,
  GoogleAuthProvider,
  getAuth,
  initializeAuth,
  onAuthStateChanged,
  type Persistence,
  signInWithCredential,
  signOut,
  type User,
} from 'firebase/auth';
import { firebaseApp } from './firebase-app';
import { isFirebaseConfigured } from './firebase-config';
import { getGoogleHealthClientId, signInToGoogle } from './google-health-auth';
import { adoptGoogleHealthTokens } from './google-health-sync';

export type CloudUser = Pick<User, 'uid' | 'displayName' | 'email' | 'photoURL'>;

/**
 * The phone signs in to Google with Google Health's sign-in (a Custom Tab, PKCE, the iOS-type OAuth client
 * from GOOGLE_HEALTH_CLIENT_ID), which asks for who you are and Google Health at once, and hands Google's
 * ID token to Firebase.
 * No native module, so it works in the APKs already installed. Firebase accepts the token once that
 * client id is in Authentication > Google > "Allowlist client IDs from external projects".
 */
export const canSignIn = isFirebaseConfigured && getGoogleHealthClientId() !== undefined;

let authInstance: Auth | null = null;
function auth(): Auth {
  if (authInstance) return authInstance;
  // Keeps the sign-in across app restarts; firebase/auth's React Native build has this, its types don't
  const { getReactNativePersistence } = require('firebase/auth') as {
    getReactNativePersistence: (storage: typeof AsyncStorage) => Persistence;
  };
  try {
    authInstance = initializeAuth(firebaseApp(), { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    // Already initialized, e.g. after a fast refresh
    authInstance = getAuth(firebaseApp());
  }
  return authInstance;
}

/** Signs in with Google; null when the sign-in is closed. Connects Google Health too when it isn't yet. */
export async function signInWithGoogle(): Promise<CloudUser | null> {
  if (!canSignIn) throw new Error('Cloud sync is not set up in this build.');
  const signIn = await signInToGoogle();
  if (!signIn) return null;
  if (!signIn.idToken) throw new Error("Google didn't return a sign-in token.");
  const user = await signInWithIdToken(signIn.idToken);
  void adoptGoogleHealthTokens(signIn.tokens);
  return user;
}

/** Signs in to Firebase with a Google ID token, e.g. from connecting Google Health */
export async function signInWithIdToken(idToken: string): Promise<CloudUser> {
  return (await signInWithCredential(auth(), GoogleAuthProvider.credential(idToken))).user;
}

export async function signOutCloud(): Promise<void> {
  if (!canSignIn) return;
  await signOut(auth());
}

export function onCloudUser(callback: (user: CloudUser | null) => void): () => void {
  if (!canSignIn) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth(), callback);
}
