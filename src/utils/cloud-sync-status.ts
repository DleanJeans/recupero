import type { SyncProgress, SyncResult } from '../store/cloud-sync-store';

interface StatusInput {
  syncing: boolean;
  progress: SyncProgress | null;
  lastSyncAt: number | null;
  lastResult: SyncResult | null;
  error: string | null;
}

/** The status line under the signed-in account: how far a sync is, or how the last one went */
export function describeSyncStatus(
  { syncing, progress, lastSyncAt, lastResult, error }: StatusInput,
  formatClock: (ms: number) => string,
): string {
  if (syncing) {
    if (!progress || progress.phase === 'checking' || progress.total === 0) return 'Syncing…';
    const percent = Math.min(100, Math.round((progress.done / progress.total) * 100));
    return `${progress.phase === 'downloading' ? 'Downloading' : 'Uploading'} ${percent}%`;
  }
  if (error) return `Sync failed: ${error}`;
  if (lastSyncAt === null) return 'Not synced yet';
  const counts =
    lastResult && (lastResult.received > 0 || lastResult.sent > 0)
      ? ` · ${lastResult.received} in, ${lastResult.sent} out`
      : '';
  return `Synced at ${formatClock(lastSyncAt)}${counts}`;
}

export type SyncIndicator = 'hidden' | 'waiting' | 'syncing' | 'synced' | 'failed';

/** How long the green check stays after a sync, in the header */
export const SYNCED_SHOWN_MS = 2_000;

interface IndicatorInput {
  signedIn: boolean;
  pending: boolean;
  syncing: boolean;
  error: string | null;
  lastSyncAt: number | null;
}

/**
 * What the sync indicator shows. In the phone header it hides once a sync is a couple of seconds old
 * (`keepSynced` false); the web sidebar's account row always shows where things stand.
 */
export function getSyncIndicator(
  { signedIn, pending, syncing, error, lastSyncAt }: IndicatorInput,
  now: number,
  keepSynced = false,
): SyncIndicator {
  if (!signedIn) return 'hidden';
  if (syncing) return 'syncing';
  if (error) return 'failed';
  if (pending) return 'waiting';
  if (lastSyncAt !== null && (keepSynced || now - lastSyncAt < SYNCED_SHOWN_MS)) return 'synced';
  return 'hidden';
}

/** The status line under the account name in the web sidebar */
export function describeSyncIndicator(
  indicator: SyncIndicator,
  lastSyncAt: number | null,
  now: number,
  formatClock: (ms: number) => string,
): string {
  switch (indicator) {
    case 'waiting':
      return 'Changes waiting…';
    case 'syncing':
      return 'Syncing…';
    case 'failed':
      return 'Sync failed';
    case 'synced':
      return lastSyncAt !== null && now - lastSyncAt < 60_000
        ? 'Synced just now'
        : `Synced at ${formatClock(lastSyncAt ?? now)}`;
    default:
      return 'Not synced yet';
  }
}
