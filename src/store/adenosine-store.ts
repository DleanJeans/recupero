import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { type AdenosineSettings, DEFAULT_ADENOSINE_SETTINGS } from '../utils/adenosine-utils';

export interface AdenosineStore extends AdenosineSettings {
  update: (patch: Partial<AdenosineSettings>) => void;
}

/** Settings of the Adenosine (sleep pressure) bar. Its level comes from sleep logs, so nothing else is stored. */
export const useAdenosineStore = create<AdenosineStore>()(
  persist(
    set => ({
      ...DEFAULT_ADENOSINE_SETTINGS,
      update: patch => set(patch),
    }),
    {
      name: 'recupero-adenosine',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
    },
  ),
);
