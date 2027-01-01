import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { type AdenosineSettings, DEFAULT_ADENOSINE_SETTINGS } from '../utils/adenosine-utils';

export interface AdenosineStore extends AdenosineSettings {
  /** End of the newest synced sleep the graph has played, so each one plays once. Stays on this device. */
  seenSleepEnd?: number;
  update: (patch: Partial<AdenosineSettings>) => void;
  markSleepSeen: (end: number) => void;
}

/** Settings of the Adenosine (sleep pressure) bar. Its level comes from sleep logs, so beyond them only the last sleep shown is
 *  stored. */
export const useAdenosineStore = create<AdenosineStore>()(
  persist(
    set => ({
      ...DEFAULT_ADENOSINE_SETTINGS,
      update: patch => set(patch),
      markSleepSeen: end => set({ seenSleepEnd: end }),
    }),
    {
      name: 'recupero-adenosine',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
    },
  ),
);
