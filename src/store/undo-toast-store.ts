import { create } from 'zustand';

export interface UndoToastMessage {
  title: string;
  body?: string;
  onUndo: () => void;
}

interface UndoToastStore {
  /** `key` changes with every message, so the same text shown twice starts its time again. */
  toast?: UndoToastMessage & { key: number };
  show: (message: UndoToastMessage) => void;
  hide: () => void;
}

/** The "Undo" message at the bottom of Dashboard and Inventory. Not persisted. */
export const useUndoToastStore = create<UndoToastStore>(set => ({
  toast: undefined,
  show: message => set(state => ({ toast: { ...message, key: (state.toast?.key ?? 0) + 1 } })),
  hide: () => set({ toast: undefined }),
}));
