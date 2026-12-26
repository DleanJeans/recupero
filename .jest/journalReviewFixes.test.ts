import type { BehaviorEntry } from '../src/types/behavior';
import type { JournalPage } from '../src/types/journal';
import { findJournalBehavior, withJournalLog, withSkippedJournalLog } from '../src/utils/journal-log-utils';
import {
  buildJournalMarkdown,
  getPersonMentions,
  getResumedJournalDay,
  JOURNAL_LONG_PAUSE_MS,
} from '../src/utils/journal-utils';

const MIN = 60_000;
const input = { date: '2026-12-17', start: 1000, writingMs: 5 * MIN, words: 200, goal: 750, minWords: 100 };
const made = () => withJournalLog({ behaviors: [] as BehaviorEntry[], categories: [] }, input);

describe('a journal left open', () => {
  it('moves to the new day after a long pause, but not from a day you picked', () => {
    const resume = (picked: string | undefined, away: number) =>
      getResumedJournalDay('2026-12-16', picked, '2026-12-17', away);
    expect(resume(undefined, JOURNAL_LONG_PAUSE_MS)).toBe('2026-12-17');
    expect(resume('2026-12-16', JOURNAL_LONG_PAUSE_MS)).toBe('2026-12-17');
    expect(resume(undefined, 5 * MIN)).toBeUndefined();
    expect(resume('2026-12-10', JOURNAL_LONG_PAUSE_MS)).toBeUndefined();
  });
});

describe("today's Journaling log", () => {
  it('stays deleted', () => {
    const [behavior] = made().behaviors;
    const deleted = withSkippedJournalLog({ ...behavior, logs: [] }, 'journal-2026-12-17');
    const state = { behaviors: [deleted], categories: [] };
    expect(withJournalLog(state, input)).toBe(state);
  });

  it('keeps a changed time and follows an emptied page', () => {
    const state = made();
    const [behavior] = state.behaviors;
    const moved = { ...behavior, logs: [{ ...behavior.logs[0], timestamp: 9000 }] };
    const next = withJournalLog({ ...state, behaviors: [moved] }, { ...input, words: 0 });
    expect(next.behaviors[0].logs[0]).toMatchObject({ timestamp: 9000, metadata: { words: 0 } });
  });

  it('keeps going on your own behavior after a rename', () => {
    const [behavior] = made().behaviors;
    const own = { ...behavior, id: 'mine', name: 'Diary' };
    expect(findJournalBehavior([own])).toBe(own);
    expect(withJournalLog({ behaviors: [own], categories: [] }, input).behaviors).toHaveLength(1);
  });
});

describe('renamed links', () => {
  const page = {
    id: '2026-12-17',
    text: 'Saw [Sam](recupero://person/p1) today',
  } as JournalPage;
  const nameOf = () => 'Samira';

  it('show the new name in the export and in mentions', () => {
    expect(buildJournalMarkdown([page], nameOf)).toContain('Saw Samira today');
    expect(getPersonMentions([page], 'p1', nameOf)[0].snippet).toBe('Saw Samira today');
    expect(buildJournalMarkdown([page], () => undefined)).toContain('Saw Sam today');
  });
});
