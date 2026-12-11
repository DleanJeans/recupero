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
