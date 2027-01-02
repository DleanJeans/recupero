import { create } from 'zustand';
import type { BehaviorMenuPage, Rect } from '../utils/behavior-menu-utils';

export interface BehaviorMenuTarget {
  behaviorId: string;
  page: BehaviorMenuPage;
  /** Whether tapping this card opens the quick page, so "More…" has somewhere to go back to. */
  hasQuick: boolean;
  /** The card or row the menu was opened from, in window coordinates. The menu keeps clear of it. */
  card: Rect;
  /** Where along the card it was pressed. */
  fingerX: number;
}

interface BehaviorMenuState {
  /** The open behaviour menu, if any. */
  menu: BehaviorMenuTarget | null;
  open: (menu: BehaviorMenuTarget) => void;
  setPage: (page: BehaviorMenuPage) => void;
  close: () => void;
}

/** The dropdown of a behaviour card (tap or long press). Not persisted. */
export const useBehaviorMenuStore = create<BehaviorMenuState>(set => ({
  menu: null,
  open: menu => set({ menu }),
  setPage: page => set(state => (state.menu ? { menu: { ...state.menu, page } } : {})),
  close: () => set({ menu: null }),
}));
