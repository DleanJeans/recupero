import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type FridgeTab = 'food' | 'meals';
export type FridgeLook = 'shelves' | 'list';
export type FridgeRange = 1 | 3 | 7;

export interface FridgeToastMessage {
  text: string;
  undo?: () => void;
}

interface FridgeUiStore {
  tab: FridgeTab;
  setTab: (tab: FridgeTab) => void;
  look: FridgeLook;
  setLook: (look: FridgeLook) => void;
  /** Days of food the totals are compared with. */
  range: FridgeRange;
  setRange: (range: FridgeRange) => void;
  /** The last thing done, shown for a few seconds with Undo. Not kept across restarts. */
  toast?: FridgeToastMessage;
  showToast: (toast: FridgeToastMessage) => void;
  hideToast: () => void;
}

/** How the Fridge screen is shown, kept across visits, and its Undo message. */
export const useFridgeUiStore = create<FridgeUiStore>()(
  persist(
    set => ({
      tab: 'food',
      setTab: tab => set({ tab }),
      look: 'shelves',
      setLook: look => set({ look }),
      range: 7,
      setRange: range => set({ range }),
      showToast: toast => set({ toast }),
      hideToast: () => set({ toast: undefined }),
    }),
    {
      name: 'fridge-ui',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ tab, look, range }) => ({ tab, look, range }),
    },
  ),
);
