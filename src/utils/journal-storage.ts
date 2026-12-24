import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PersistStorage, StorageValue } from 'zustand/middleware';
import type { JournalPage } from '../types/journal';

export const JOURNAL_STORAGE_KEY = 'recupero-journal';
export const journalMonthKey = (month: string) => `${JOURNAL_STORAGE_KEY}:${month}`;

type JournalState = { pages: JournalPage[] } & Record<string, unknown>;
/** What the main key holds: everything but the pages, and the months that have some. */
type JournalIndex = { state: Record<string, unknown> & { months?: string[] }; version?: number };

const monthOf = (page: JournalPage) => page.id.slice(0, 7);

/**
 * Keeps the journal in one storage item per month. Android can't read a single item over about 2 MB, which a year or
 * two of writing would reach. Only months whose pages changed are written.
 */
export function createJournalStorage<S>(): PersistStorage<S> {
  /** The pages each month held when last read or written, to skip months that didn't change */
  const saved = new Map<string, JournalPage[]>();
  // One write at a time, so an older one can't land on top of a newer one
  let queue: Promise<unknown> = Promise.resolve();

  const write = async (name: string, value: StorageValue<S>) => {
    const { pages, ...rest } = value.state as unknown as JournalState;
    const months = new Map<string, JournalPage[]>();
    for (const page of pages ?? []) months.set(monthOf(page), [...(months.get(monthOf(page)) ?? []), page]);
    for (const [month, items] of months) {
      const before = saved.get(month);
      if (before && before.length === items.length && before.every((page, i) => page === items[i])) continue;
      await AsyncStorage.setItem(journalMonthKey(month), JSON.stringify(items));
      saved.set(month, items);
    }
    const index: JournalIndex = { state: { ...rest, months: [...months.keys()].sort() }, version: value.version };
    await AsyncStorage.setItem(name, JSON.stringify(index));
    for (const month of [...saved.keys()]) {
      if (months.has(month)) continue;
      await AsyncStorage.removeItem(journalMonthKey(month));
      saved.delete(month);
    }
  };

  return {
    getItem: async name => {
      await queue.catch(() => {});
      const json = await AsyncStorage.getItem(name);
      if (!json) return null;
      const { state, version } = JSON.parse(json) as JournalIndex;
      const { months = [], ...rest } = state;
      const pages: JournalPage[] = [];
      for (const month of months) {
        const items = JSON.parse((await AsyncStorage.getItem(journalMonthKey(month))) ?? '[]') as JournalPage[];
        saved.set(month, items);
        pages.push(...items);
      }
      return { state: { ...rest, pages } as unknown as S, version };
    },
    setItem: (name, value) => {
      const next = queue.catch(() => {}).then(() => write(name, value));
      queue = next;
      return next;
    },
    removeItem: async name => {
      await queue.catch(() => {});
      for (const month of saved.keys()) await AsyncStorage.removeItem(journalMonthKey(month));
      saved.clear();
      await AsyncStorage.removeItem(name);
    },
  };
}
