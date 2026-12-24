import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { JournalPage } from '../types/journal';
import { createJournalStorage, JOURNAL_STORAGE_KEY } from '../utils/journal-storage';
import { DEFAULT_JOURNAL_GOAL, editJournalPage, getJournalPage, normalizeJournalGoal } from '../utils/journal-utils';

export interface JournalStore {
  /** One per day that was written on. */
  pages: JournalPage[];
  /** Words a day for the second star. */
  goal: number;
  setGoal: (goal: number) => void;
  /** Saves a day's text and counts the time since the last edit as writing, unless it was a long pause. */
  writePage: (date: string, text: string, now?: number) => void;
}

/** Also used by cloud sync and backups, which read and write the store's saved copy themselves. */
export const journalStorage = createJournalStorage<Pick<JournalStore, 'pages' | 'goal'>>();

/** When the last edit was, to count writing time. Not saved: a new start begins with a pause. */
let lastEdit = { date: '', at: 0 };

export const useJournalStore = create<JournalStore>()(
  persist(
    set => ({
      pages: [],
      goal: DEFAULT_JOURNAL_GOAL,
      setGoal: goal => set({ goal: normalizeJournalGoal(goal) }),
      writePage: (date, text, now = Date.now()) => {
        const sinceLastEdit = lastEdit.date === date ? now - lastEdit.at : 0;
        lastEdit = { date, at: now };
        set(state => {
          const previous = getJournalPage(state.pages, date);
          if (previous ? previous.text === text : text === '') return state;
          const page = editJournalPage(previous, date, text, now, sinceLastEdit);
          return {
            pages: previous ? state.pages.map(item => (item.id === date ? page : item)) : [...state.pages, page],
          };
        });
      },
    }),
    {
      name: JOURNAL_STORAGE_KEY,
      storage: journalStorage,
      partialize: ({ pages, goal }) => ({ pages, goal }),
    },
  ),
);
