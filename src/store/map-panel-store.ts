import { create } from 'zustand';
import { confirmDiscard } from '../utils/discard-guard-utils';

/** What beside the Map can hold something unsaved: the profile, or names picked in Add ties. */
type Unsaved = 'profile' | 'ties';

const NOTHING: Record<Unsaved, boolean> = { profile: false, ties: false };

interface MapPanelState {
  dirty: Record<Unsaved, boolean>;
  setDirty: (what: Unsaved, dirty: boolean) => void;
  /** Runs `then`, which takes the panel away, asking first when it would lose changes. */
  leave: (then: () => void) => void;
  /** Add ties opened on the Map tab; without an anchor it is for you. */
  adding: { anchorId?: string } | null;
  openAdd: (anchorId?: string) => void;
  closeAdd: () => void;
}

export const useMapPanelStore = create<MapPanelState>((set, get) => ({
  dirty: NOTHING,
  setDirty: (what, dirty) => set(state => ({ dirty: { ...state.dirty, [what]: dirty } })),
  leave: then => {
    const { profile, ties } = get().dirty;
    if (!profile && !ties) return then();
    confirmDiscard(() => {
      set({ dirty: NOTHING });
      then();
    });
  },
  adding: null,
  // Already open: it stays as it is, with the names picked so far
  openAdd: anchorId => set(state => (state.adding ? state : { adding: { anchorId } })),
  closeAdd: () => set({ adding: null }),
}));
