import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { AwayReport, AwaySnapshot } from '../utils/away-report-utils';

interface AwayStore {
  /** XP and need levels when the app last went to the background. */
  snapshot: AwaySnapshot | null;
  setSnapshot: (snapshot: AwaySnapshot) => void;
  /** "While you were away" dialog on screen. Not persisted. */
  report: AwayReport | null;
  /** The report is sample data from the Settings preview. */
  preview: boolean;
  showReport: (report: AwayReport, preview?: boolean) => void;
  dismissReport: () => void;
}

export const useAwayStore = create<AwayStore>()(
  persist(
    set => ({
      snapshot: null,
      setSnapshot: snapshot => set({ snapshot }),
      report: null,
      preview: false,
      showReport: (report, preview = false) => set({ report, preview }),
      dismissReport: () => set({ report: null, preview: false }),
    }),
    {
      name: 'recupero-away',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: state => ({ snapshot: state.snapshot }),
    },
  ),
);
