// The Firebase project's web config (Firebase console > Project settings > Your apps > Recupero web).
// These values only name the project; they aren't secrets, and what a signed-in user can read or write
// is set by the Firestore rules (firestore.rules). Emptied, sign-in stays off.
export const firebaseConfig = {
  apiKey: 'AIzaSyCdTCdToxWd0stPjzA60B1PGQqZwKkYdqs',
  authDomain: 'recuperolado.firebaseapp.com',
  projectId: 'recuperolado',
  storageBucket: 'recuperolado.firebasestorage.app',
  messagingSenderId: '426685049579',
  appId: '1:426685049579:web:16653998cb62effe2e2cae',
};

/** Whether the Firebase project is filled in above */
export const isFirebaseConfigured = firebaseConfig.apiKey !== '' && firebaseConfig.projectId !== '';
