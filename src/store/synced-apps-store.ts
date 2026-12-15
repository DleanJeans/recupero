import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { SyncedApp } from '../utils/synced-apps-utils';

interface SyncedAppsStore {
  /** The phone's launchable apps with icon copies, for the web's icon picker */
  apps: SyncedApp[];
  setApps: (apps: SyncedApp[]) => void;
}

export const useSyncedAppsStore = create<SyncedAppsStore>()(
  persist(
    set => ({
      apps: [],
      setApps: apps => set({ apps }),
    }),
    {
      name: 'recupero-synced-apps',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      partialize: state => ({ apps: state.apps }),
    },
  ),
);
