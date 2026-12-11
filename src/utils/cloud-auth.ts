import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthRequest, exchangeCodeAsync, ResponseType } from 'expo-auth-session';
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
import { getGoogleHealthClientId } from './google-health-auth';
import { GOOGLE_AUTH_DISCOVERY, getGoogleRedirectScheme } from './google-health-utils';

export type CloudUser = Pick<User, 'uid' | 'displayName' | 'email' | 'photoURL'>;

/**
 * The phone signs in to Google the way Google Health does (a Custom Tab, PKCE, the iOS-type OAuth client
 * from GOOGLE_HEALTH_CLIENT_ID), asking only for who you are, and hands Google's ID token to Firebase.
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

/** Signs in with Google; null when the sign-in is closed */
export async function signInWithGoogle(): Promise<CloudUser | null> {
  const clientId = getGoogleHealthClientId();
  const scheme = clientId ? getGoogleRedirectScheme(clientId) : undefined;
  if (!canSignIn || !clientId || !scheme) throw new Error('Cloud sync is not set up in this build.');
  const redirectUri = `${scheme}:/oauthredirect`;
  const request = new AuthRequest({
    clientId,
    redirectUri,
    scopes: ['openid', 'email', 'profile'],
    responseType: ResponseType.Code,
    usePKCE: true,
    extraParams: { prompt: 'select_account' },
  });
  const result = await request.promptAsync(GOOGLE_AUTH_DISCOVERY);
  if (result.type !== 'success') {
    if (result.type === 'error') throw new Error(result.error?.message ?? 'Google sign-in failed.');
    return null;
  }
  const tokens = await exchangeCodeAsync(
    {
      clientId,
      redirectUri,
      code: result.params.code,
      extraParams: request.codeVerifier ? { code_verifier: request.codeVerifier } : undefined,
    },
    GOOGLE_AUTH_DISCOVERY,
  );
  if (!tokens.idToken) throw new Error("Google didn't return a sign-in token.");
  return (await signInWithCredential(auth(), GoogleAuthProvider.credential(tokens.idToken))).user;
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
