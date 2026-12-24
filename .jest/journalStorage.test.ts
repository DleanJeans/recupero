import { vi } from 'vitest';

const stored = vi.hoisted(() => new Map<string, string>());
const writes = vi.hoisted(() => [] as string[]);
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => stored.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      writes.push(key);
      stored.set(key, value);
    },
    removeItem: async (key: string) => void stored.delete(key),
  },
}));

import type { JournalPage } from '../src/types/journal';
import { createJournalStorage, JOURNAL_STORAGE_KEY, journalMonthKey } from '../src/utils/journal-storage';

type State = { pages: JournalPage[]; goal: number };
const page = (id: string, text: string): JournalPage => ({
  id,
  text,
  words: 1,
  writingMs: 0,
  startedAt: 1,
  updatedAt: 1,
});

describe('journal storage', () => {
  beforeEach(() => {
    stored.clear();
    writes.length = 0;
  });

  it('keeps one item per month and reads them back as one list', async () => {
    const state: State = { goal: 750, pages: [page('2026-11-30', 'a'), page('2026-12-01', 'b')] };
    await createJournalStorage<State>().setItem(JOURNAL_STORAGE_KEY, { state, version: 0 });
    expect([...stored.keys()].sort()).toEqual([
      JOURNAL_STORAGE_KEY,
      journalMonthKey('2026-11'),
      journalMonthKey('2026-12'),
    ]);
    expect(stored.get(JOURNAL_STORAGE_KEY)).not.toContain('"text"');
    expect(await createJournalStorage<State>().getItem(JOURNAL_STORAGE_KEY)).toEqual({ state, version: 0 });
  });

  it('writes only the month that changed, and drops a month without pages', async () => {
    const storage = createJournalStorage<State>();
    const old = page('2026-11-30', 'a');
    await storage.setItem(JOURNAL_STORAGE_KEY, { state: { goal: 750, pages: [old, page('2026-12-01', 'b')] } });
    writes.length = 0;
    await storage.setItem(JOURNAL_STORAGE_KEY, { state: { goal: 750, pages: [old, page('2026-12-01', 'bc')] } });
    expect(writes).toEqual([journalMonthKey('2026-12'), JOURNAL_STORAGE_KEY]);
    await storage.setItem(JOURNAL_STORAGE_KEY, { state: { goal: 750, pages: [page('2026-12-01', 'bc')] } });
    expect(stored.has(journalMonthKey('2026-11'))).toBe(false);
  });

  it('saves in order when writes come quickly', async () => {
    const storage = createJournalStorage<State>();
    const save = (text: string) =>
      storage.setItem(JOURNAL_STORAGE_KEY, { state: { goal: 750, pages: [page('2026-12-01', text)] } });
    await Promise.all([save('1'), save('12'), save('123')]);
    expect((await storage.getItem(JOURNAL_STORAGE_KEY))?.state.pages[0].text).toBe('123');
  });

  it('gives nothing before the first page', async () => {
    expect(await createJournalStorage<State>().getItem(JOURNAL_STORAGE_KEY)).toBeNull();
  });
});
