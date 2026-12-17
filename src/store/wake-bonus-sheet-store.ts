import { create } from 'zustand';

interface WakeBonusSheetStore {
  /** Time the explainer describes (now, or a log's time). Undefined = closed. */
  at?: number;
  open: (at?: number) => void;
  close: () => void;
}

/** The wake-up bonus explainer, opened from any multiplier chip. */
export const useWakeBonusSheetStore = create<WakeBonusSheetStore>(set => ({
  at: undefined,
  open: at => set({ at: at ?? Date.now() }),
  close: () => set({ at: undefined }),
}));
