import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { firebaseApp } from './firebase-app';
import { isFirebaseConfigured } from './firebase-config';

export type CloudUser = Pick<User, 'uid' | 'displayName' | 'email' | 'photoURL'>;

const auth = () => getAuth(firebaseApp());

/** Whether this build can sign in to Google */
export const canSignIn = isFirebaseConfigured;

export async function signInWithGoogle(): Promise<CloudUser | null> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return (await signInWithPopup(auth(), provider)).user;
}

/** The phone's Google Health sign-in also signs in to Cloud sync; the web has no Google Health */
export async function signInWithIdToken(_idToken: string): Promise<CloudUser> {
  throw new Error('Not used on the web');
}

export const signOutCloud = () => signOut(auth());

export function onCloudUser(callback: (user: CloudUser | null) => void): () => void {
  if (!canSignIn) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth(), callback);
}
