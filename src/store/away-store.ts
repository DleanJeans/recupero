import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { AwayReport, AwaySnapshot } from '../utils/away-report-utils';

interface AwayStore {
  /** XP and need levels when the app last went to the background. */
  snapshot: AwaySnapshot | null;
  setSnapshot: (snapshot: AwaySnapshot) => void;
  /** The last real "since you last opened" report, kept so it can be shown again. */
  lastReport: AwayReport | null;
  /** The screen should be (or is) open. Not persisted. */
  open: boolean;
  /** Sample report from the Settings preview; tabs are hidden while it shows. */
  previewReport: AwayReport | null;
  showReport: (report: AwayReport) => void;
  showPreview: (report: AwayReport) => void;
  /** Open the screen again on the last report (or on a time tab when there is none). */
  reopen: () => void;
  dismissReport: () => void;
}

export const useAwayStore = create<AwayStore>()(
  persist(
    set => ({
      snapshot: null,
      setSnapshot: snapshot => set({ snapshot }),
      lastReport: null,
      open: false,
      previewReport: null,
      showReport: report => set({ lastReport: report, open: true, previewReport: null }),
      showPreview: report => set({ open: true, previewReport: report }),
      reopen: () => set({ open: true, previewReport: null }),
      dismissReport: () => set({ open: false, previewReport: null }),
    }),
    {
      name: 'recupero-away',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: state => ({ snapshot: state.snapshot, lastReport: state.lastReport }),
    },
  ),
);
