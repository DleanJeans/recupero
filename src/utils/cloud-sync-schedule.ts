import type { AppStateStatus } from 'react-native';

/** A change (a log, a task done, a setting) syncs this long after changes stop coming */
export const CHANGE_DELAY_MS = 3_000;
/**
 * Stores the app changes on its own all the time, without a tap (Sunlight's position trail while tracking),
 * sync this long after a change, quietly: no sync indicator, and not a sync every few seconds
 */
export const BACKGROUND_CHANGE_DELAY_MS = 5 * 60_000;
export const BACKGROUND_STORES = new Set(['recupero-sunlight']);
/** A change another device sent (seen live) syncs this long after, so a burst of records syncs once */
export const REMOTE_CHANGE_DELAY_MS = 1_000;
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

/** A record the live listener sees is this device's own write coming back when it has the text sent last */
export function isOwnEcho(sentHash: string | undefined, remoteHash: string): boolean {
  return sentHash !== undefined && sentHash === remoteHash;
}

/** Whether the browser says it has no network (navigator.onLine false). Unknown counts as online. */
export function isBrowserOffline(nav: { onLine?: boolean } | undefined): boolean {
  return nav?.onLine === false;
}

/** Whether coming back online should sync now: as when the app comes back */
export function shouldSyncOnReconnect(state: ScheduleState): boolean {
  return shouldSyncOnAppState('active', state);
}
