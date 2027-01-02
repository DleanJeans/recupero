import { create } from 'zustand';

interface FloatingPillsStore {
  /** How tall the timer and update pills floating at the bottom are now. 0 when none show. Not saved. */
  height: number;
  setHeight: (height: number) => void;
}

export const useFloatingPillsStore = create<FloatingPillsStore>()(set => ({
  height: 0,
  setHeight: height => set({ height }),
}));
