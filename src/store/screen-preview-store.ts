import { create } from 'zustand';

interface ScreenPreviewState {
  /** The route asked for, until the navigator shows it. */
  pending: string | null;
  /** The previewed screen's route key. */
  key: string | null;
  /** Whether that screen is the one in view. */
  shown: boolean;
  start: (routeName: string) => void;
  settle: (route: { name: string; key: string } | undefined) => void;
  clear: () => void;
}

/** A screen opened from Screen use to look at: it isn't counted, and says so (REC-194). Never saved. */
export const useScreenPreviewStore = create<ScreenPreviewState>()(set => ({
  pending: null,
  key: null,
  shown: false,
  start: routeName => set({ pending: routeName }),
  settle: route =>
    set(state => {
      const key = state.pending != null && route?.name === state.pending ? route.key : state.key;
      return { pending: null, key, shown: key != null && route?.key === key };
    }),
  clear: () => set({ pending: null, key: null, shown: false }),
}));
