import type { AppStateStatus } from 'react-native';

/** A change syncs this long after changes stop coming */
export const CHANGE_DELAY_MS = 15_000;
/** Coming back to the app syncs when the last sync is older than this */
export const RESUME_SYNC_GAP_MS = 5 * 60_000;

interface ScheduleState {
  /** Something changed since the last sync started */
  dirty: boolean;
  lastSyncAt: number | null;
  now: number;
}

/** Whether the app going away or coming back should sync now */
export function shouldSyncOnAppState(appState: AppStateStatus, { dirty, lastSyncAt, now }: ScheduleState): boolean {
  // Leaving: send what's waiting, before the app may be closed
  if (appState === 'background') return dirty;
  // Back: take what the other devices changed meanwhile
  if (appState === 'active') return dirty || lastSyncAt === null || now - lastSyncAt >= RESUME_SYNC_GAP_MS;
  return false;
}
