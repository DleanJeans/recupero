import { create } from 'zustand';
import { confirmDiscard } from '../utils/discard-guard-utils';

interface PanelProfileState {
  /** Whether the profile beside the Map (web) has changes that aren't saved. */
  dirty: boolean;
  setDirty: (dirty: boolean) => void;
  /** Runs `then`, which takes that profile away, asking first when it would lose changes. */
  leave: (then: () => void) => void;
}

export const usePanelProfileStore = create<PanelProfileState>((set, get) => ({
  dirty: false,
  setDirty: dirty => set({ dirty }),
  leave: then => {
    if (!get().dirty) return then();
    confirmDiscard(() => {
      set({ dirty: false });
      then();
    });
  },
}));
