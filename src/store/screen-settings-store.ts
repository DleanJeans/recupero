import { create } from 'zustand';

/** Screens with their own settings sheet, behind the gear in their header. */
export type ScreenSettingsId = 'shopping' | 'timer' | 'reminders' | 'journal';

interface ScreenSettingsStore {
  /** Screen whose settings sheet is open. */
  openId?: ScreenSettingsId;
  open: (id: ScreenSettingsId) => void;
  close: () => void;
}

/** Which screen's settings sheet is open: from its gear, or from its row in Settings. */
export const useScreenSettingsStore = create<ScreenSettingsStore>(set => ({
  openId: undefined,
  open: id => set({ openId: id }),
  close: () => set({ openId: undefined }),
}));
