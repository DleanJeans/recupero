import { create } from 'zustand';
import { type IdentityFill, mergeIdentityFills } from '../utils/identity-fill-utils';

interface IdentityFillStore {
  /** Votes waiting for Routines to be in front, so they can fill their bars there. Not persisted. */
  waiting: IdentityFill[];
  /** Routines is in front. */
  inFront: boolean;
  /** The card is on screen with identity bars. */
  playing: boolean;
  add: (fills: IdentityFill[]) => void;
  /** Hands over what is waiting and empties it. */
  take: () => IdentityFill[];
  setInFront: (inFront: boolean) => void;
  setPlaying: (playing: boolean) => void;
}

export const useIdentityFillStore = create<IdentityFillStore>((set, get) => ({
  waiting: [],
  inFront: false,
  playing: false,
  add: fills => set(state => ({ waiting: mergeIdentityFills(state.waiting, fills) })),
  take: () => {
    const { waiting } = get();
    if (waiting.length > 0) set({ waiting: [] });
    return waiting;
  },
  setInFront: inFront => set({ inFront }),
  setPlaying: playing => set({ playing }),
}));

/** Whether a rank-up dialog has to wait for the identity card. */
export const isIdentityCardDue = (state: IdentityFillStore) =>
  state.playing || (state.inFront && state.waiting.length > 0);
