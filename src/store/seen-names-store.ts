import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { SeenName, SeenNumber } from '../types/seen-name';

interface SeenNamesStore {
  /** Chat names to fill profiles from. They stay on this phone: nothing here syncs. */
  names: SeenName[];
  numbers: SeenNumber[];
}

export const useSeenNamesStore = create<SeenNamesStore>()(
  persist((): SeenNamesStore => ({ names: [], numbers: [] }), {
    name: 'recupero-seen-names',
    storage: createJSONStorage(() => AsyncStorage),
  }),
);
