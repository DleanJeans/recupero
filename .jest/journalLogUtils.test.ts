import type { BehaviorEntry, Category } from '../src/types/behavior';
import {
  JOURNAL_BEHAVIOR_ID,
  JOURNAL_CATEGORY_ID,
  type JournalLogInput,
  withJournalGoal,
  withJournalLog,
} from '../src/utils/journal-log-utils';

const START = 1_800_000_000_000;
const input = (extra: Partial<JournalLogInput> = {}): JournalLogInput => ({
  date: '2026-12-24',
  start: START,
  writingMs: 5 * 60_000,
  words: 120,
  goal: 750,
  minWords: 100,
  ...extra,
});
const empty = { behaviors: [] as BehaviorEntry[], categories: [] as Category[] };

describe('journal log', () => {
  it('waits for a minute of writing or a star', () => {
    expect(withJournalLog(empty, input({ writingMs: 30_000, words: 20 }))).toBe(empty);
    expect(withJournalLog(empty, input({ writingMs: 0, words: 100 })).behaviors).toHaveLength(1);
  });

  it('makes a private Journaling behavior with XP for time and a words goal', () => {
    const { behaviors, categories } = withJournalLog(empty, input());
    expect(behaviors[0]).toMatchObject({
      id: JOURNAL_BEHAVIOR_ID,
      private: true,
      xpEnabled: true,
      durationXpEnabled: true,
      lastTimestamp: START + 5 * 60_000,
    });
    expect(behaviors[0].logs).toEqual([
      { id: 'journal-2026-12-24', timestamp: START, endTimestamp: START + 5 * 60_000, metadata: { words: 120 } },
    ]);
    expect(categories[0].metadataFields?.[0]).toMatchObject({ key: 'words', dailyGoal: 750 });
    expect(withJournalGoal(categories, 300)[0].metadataFields?.[0].dailyGoal).toBe(300);
  });

  it('updates the same log as the page grows, and changes nothing when nothing did', () => {
    const first = withJournalLog(empty, input());
    expect(withJournalLog(first, input())).toBe(first);
    const second = withJournalLog(first, input({ writingMs: 9 * 60_000, words: 400 }));
    expect(second.behaviors[0].logs).toHaveLength(1);
    expect(second.behaviors[0].logs[0].metadata?.words).toBe(400);
    expect(second.categories).toHaveLength(1);
  });

  it('uses a Journaling behavior the user already has, and leaves its category alone', () => {
    const mine = {
      id: 'x',
      name: 'Journaling',
      categoryId: 'c',
      logs: [],
      lastTimestamp: null,
    } as unknown as BehaviorEntry;
    const next = withJournalLog({ behaviors: [mine], categories: [] }, input());
    expect(next.behaviors).toHaveLength(1);
    expect(next.behaviors[0]).toMatchObject({ id: 'x', categoryId: 'c' });
    expect(next.categories.some(category => category.id === JOURNAL_CATEGORY_ID)).toBe(false);
  });
});
