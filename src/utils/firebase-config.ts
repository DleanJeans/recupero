// The Firebase project's web config (Firebase console > Project settings > Your apps > Recupero web).
// These values only name the project; they aren't secrets, and what a signed-in user can read or write
// is set by the Firestore rules (firestore.rules). Emptied, sign-in stays off.
export const firebaseConfig = {
  apiKey: 'AIzaSyCAmgIjTb1uyrR8cpMBbMCYtFvRtEg-WmI',
  authDomain: 'recupero-app.firebaseapp.com',
  projectId: 'recupero-app',
  storageBucket: 'recupero-app.firebasestorage.app',
  messagingSenderId: '988014737035',
  appId: '1:988014737035:web:dc822de23d3f938a24868e',
};

/** Whether the Firebase project is filled in above */
export const isFirebaseConfigured = firebaseConfig.apiKey !== '' && firebaseConfig.projectId !== '';
