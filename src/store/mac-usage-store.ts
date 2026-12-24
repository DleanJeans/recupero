import { create } from 'zustand';
import type { MacApp } from '../utils/mac-usage-utils';

/** What the Recupero Mac app sent, read live from the cloud. Not saved: the time itself is in the behaviors' logs. */
interface MacUsageStore {
  /** Apps seen on the Mac in the last 7 days, most used first. Null: no Mac connected, or not read yet. */
  apps: MacApp[] | null;
}

export const useMacUsageStore = create<MacUsageStore>(() => ({ apps: null }));
