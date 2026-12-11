import { create } from 'zustand';
import type { CloudUser } from '../utils/cloud-auth';

export interface SyncResult {
  /** Records changed on this device by the sync, from the cloud or merged */
  received: number;
  /** Records sent to the cloud */
  sent: number;
}

/** How far a sync is: records downloaded, or characters uploaded */
export interface SyncProgress {
  phase: 'checking' | 'downloading' | 'uploading';
  done: number;
  total: number;
}

interface CloudSyncStore {
  user: CloudUser | null;
  /** Firebase has said whether someone is signed in; false while it's still restoring */
  authReady: boolean;
  /** Something changed here that the next sync sends */
  pending: boolean;
  syncing: boolean;
  progress: SyncProgress | null;
  lastSyncAt: number | null;
  lastResult: SyncResult | null;
  error: string | null;
}

/** Who is signed in to cloud sync and how the last sync went, for Settings' Cloud sync section */
export const useCloudSyncStore = create<CloudSyncStore>(() => ({
  user: null,
  authReady: false,
  pending: false,
  syncing: false,
  progress: null,
  lastSyncAt: null,
  lastResult: null,
  error: null,
}));
