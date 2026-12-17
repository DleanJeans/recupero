import { GoogleAuthProvider, getAuth, signInWithPopup } from 'firebase/auth';
import type { HealthTokens } from '../types/health';
import { firebaseApp } from './firebase-app';
import { GOOGLE_HEALTH_SCOPES } from './google-health-utils';

/** Google's access token from a web sign-in lasts an hour and comes with no refresh token */
const WEB_TOKEN_LIFETIME_MS = 3_600_000;

/**
 * Web Google sign-in through the Firebase project's popup, asking for Google Health on top of who you are.
 * Gives a 1-hour access token (no refresh token), so Fitbit has to be connected again after that.
 * No ID token is passed on, so this never turns on Cloud sync. Undefined when the popup is closed.
 */
export async function signInToGoogleOnWeb(): Promise<{ tokens: HealthTokens } | undefined> {
  const provider = new GoogleAuthProvider();
  for (const scope of GOOGLE_HEALTH_SCOPES) provider.addScope(scope);
  try {
    const result = await signInWithPopup(getAuth(firebaseApp()), provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) throw new Error("Google didn't return Fitbit access.");
    return {
      tokens: { accessToken: credential.accessToken, expiresAt: Date.now() + WEB_TOKEN_LIFETIME_MS },
    };
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return undefined;
    throw error;
  }
}
