import { Settings } from 'react-native';

/** Longest that work put off until the app shows waits for it, e.g. when iOS starts the app unseen for a place. */
const MAX_WAIT_MS = 5000;

let markReady: () => void = () => undefined;
const ready = new Promise<void>(resolve => {
  markReady = resolve;
});

/** The app's fonts are in, so its first screen can draw. */
export function markAppReady(): void {
  markReady();
}

/** Test branch only (REC-197): -reproOld 1 runs the code as it was. */
export const REPRO_OLD = process.env.EXPO_PUBLIC_REPRO === '1' && Settings.get('reproOld') != null;

/**
 * Resolves once the first screen can draw. For native questions that may hold up others: Expo's modules answer one at
 * a time on iPhone, fonts included, so one that iOS never answers would leave the app on its opening screen (REC-197).
 */
export function whenAppReady(maxWaitMs = MAX_WAIT_MS): Promise<void> {
  return Promise.race([ready, new Promise<void>(resolve => setTimeout(resolve, maxWaitMs))]);
}
