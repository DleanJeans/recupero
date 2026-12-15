import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { adjustRestSession, type RestSession } from '../utils/rest-timer-utils';

interface RestTimerStore {
  /** The rest counting down (or over time) after a set, or undefined when none is showing. */
  session?: RestSession;
  start: (session: RestSession) => void;
  /** −15 / +15 on the pill. */
  adjust: (deltaSec: number, now: number) => void;
  clear: () => void;
}

/** The workout rest timer between sets (see rest-timer-utils). One rest at a time: a new set replaces it. */
export const useRestTimerStore = create<RestTimerStore>()(
  persist(
    (set, get) => ({
      session: undefined,
      start: session => set({ session }),
      adjust: (deltaSec, now) => {
        const { session } = get();
        if (session) set({ session: adjustRestSession(session, deltaSec, now) });
      },
      clear: () => set({ session: undefined }),
    }),
    {
      name: 'recupero-rest-timer',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
