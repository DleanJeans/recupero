import { useEffect, useState } from 'react';
import { useCloudSyncStore } from '../store/cloud-sync-store';
import { getSyncIndicator, SYNCED_SHOWN_MS, type SyncIndicator } from '../utils/cloud-sync-status';

/** The sync indicator's state, re-checked when the "synced" check should go away (or every minute when kept) */
export function useSyncIndicator(keepSynced = false): { indicator: SyncIndicator; now: number } {
  const signedIn = useCloudSyncStore(state => state.user !== null);
  const pending = useCloudSyncStore(state => state.pending);
  const syncing = useCloudSyncStore(state => state.syncing);
  const error = useCloudSyncStore(state => state.error);
  const lastSyncAt = useCloudSyncStore(state => state.lastSyncAt);
  const [now, setNow] = useState(() => Date.now());
  const indicator = getSyncIndicator({ signedIn, pending, syncing, error, lastSyncAt }, now, keepSynced);

  useEffect(() => {
    setNow(Date.now());
  }, [lastSyncAt, syncing, pending]);

  useEffect(() => {
    if (indicator !== 'synced' || lastSyncAt === null) return;
    // Header: hide the check after a moment. Sidebar: move "just now" on to the time.
    const wait = keepSynced ? 60_000 : Math.max(0, lastSyncAt + SYNCED_SHOWN_MS - Date.now());
    const id = setTimeout(() => setNow(Date.now()), wait + 50);
    return () => clearTimeout(id);
  }, [indicator, lastSyncAt, keepSynced]);

  return { indicator, now };
}
