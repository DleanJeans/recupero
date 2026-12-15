import { create } from 'zustand';
import type { NeedFill } from '../utils/need-fill-utils';

interface NeedFillPreviewStore {
  /** Sample fills from Settings waiting for the overlay to play them. Not persisted. */
  preview: NeedFill[] | null;
  showPreview: (fills: NeedFill[]) => void;
  clearPreview: () => void;
}

export const useNeedFillPreviewStore = create<NeedFillPreviewStore>(set => ({
  preview: null,
  showPreview: fills => set({ preview: fills }),
  clearPreview: () => set({ preview: null }),
}));
