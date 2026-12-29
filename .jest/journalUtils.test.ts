import type { JournalPage } from '../src/types/journal';
import {
  countJournalWords,
  findJournalLinks,
  formatJournalLink,
  getBoxLink,
  mergeJournalText,
  plainJournalLine,
  toPortableMarkdown,
} from '../src/utils/journal-text-utils';
import {
  buildJournalMarkdown,
  editJournalPage,
  formatJournalProgress,
  getJournalDays,
  getJournalStars,
  getJournalStreak,
  getJournalTaskIds,
  getPersonMentions,
  mergeJournalPages,
} from '../src/utils/journal-utils';

const page = (id: string, text: string, extra: Partial<JournalPage> = {}): JournalPage => ({
  id,
  text,
  words: countJournalWords(text),
  writingMs: 0,
  startedAt: 1,
  updatedAt: 1,
  ...extra,
});

describe('formatJournalProgress', () => {
  it('shows the words against the goal, also before anything is written', () => {
    expect(formatJournalProgress(0, 750)).toBe('0 / 750 words');
    expect(formatJournalProgress(812, 750)).toBe('812 / 750 words');
  });
});

describe('journal text', () => {
  it('finds links, task tags and the log a behavior link remembers', () => {
    const line = `- [x] ${formatJournalLink('behavior', 'b1', 'Run', 'log-9')} with ${formatJournalLink('person', 'p1', 'An')}`;
    expect(findJournalLinks(line).map(({ type, id, label, logId, tag }) => ({ type, id, label, logId, tag }))).toEqual([
      { type: 'behavior', id: 'b1', label: 'Run', logId: 'log-9', tag: false },
      { type: 'person', id: 'p1', label: 'An', logId: undefined, tag: false },
    ]);
    expect(getBoxLink(line)?.id).toBe('b1');
    expect(getBoxLink(line.slice(6))).toBeUndefined();
    expect(getBoxLink(`- [ ] Ask ${formatJournalLink('person', 'p1', 'An')}`)).toBeUndefined();
  });

  it('keeps brackets in a name from breaking the link', () => {
    expect(findJournalLinks(formatJournalLink('task', 't1', 'Fix [web] bug'))[0].label).toBe('Fix  web  bug');
  });

  it('counts written words only', () => {
    expect(countJournalWords('# Thursday\n\n- [ ] Call the dentist [task](recupero://task/t-1)')).toBe(4);
    expect(countJournalWords('**Shoes by** the _door_, it’s fine')).toBe(6);
    expect(countJournalWords('Đi ăn phở với [An](recupero://person/p1)')).toBe(5);
    expect(countJournalWords('- [ ] \n> \n***')).toBe(0);
  });

  it('reads a line without its marks', () => {
    expect(plainJournalLine('- [x] **Call** [An](recupero://person/p1) [task](recupero://task/t1)')).toBe('Call An');
    expect(plainJournalLine('2. snake_case stays')).toBe('snake_case stays');
  });

  it('writes links as names for other apps', () => {
    expect(toPortableMarkdown('- [ ] Buy rice [task](recupero://task/t1)\nMet [An](recupero://person/p1).')).toBe(
      '- [ ] Buy rice\nMet An.',
    );
  });
});

describe('merging a page written on two devices', () => {
  it('uses the longer one when one goes on from the other', () => {
    expect(mergeJournalText('One', 'One two')).toBe('One two');
    expect(mergeJournalText('a\nb\nc', 'a\nc')).toBe('a\nb\nc');
  });

  it('keeps what both wrote and the shared lines once', () => {
    expect(mergeJournalText('start\nphone\nend', 'start\nweb\nend')).toBe('start\nphone\nweb\nend');
  });

  it('gives the same page on both devices, and merging again changes nothing', () => {
    const phone = page('2026-12-24', 'start\nphone', { startedAt: 5, writingMs: 100, updatedAt: 9 });
    const web = page('2026-12-24', 'start\nweb', { startedAt: 7, writingMs: 300, updatedAt: 8 });
    const merged = mergeJournalPages(phone, web);
    expect(JSON.stringify(mergeJournalPages(web, phone))).toBe(JSON.stringify(merged));
    expect(merged).toMatchObject({ text: 'start\nphone\nweb', words: 3, writingMs: 300, startedAt: 5, updatedAt: 9 });
    expect(mergeJournalPages(merged, web)).toEqual(merged);
    expect(mergeJournalPages(phone, merged)).toEqual(merged);
  });
});

describe('journal pages', () => {
  it('counts writing time, but not a long pause', () => {
    const first = editJournalPage(undefined, '2026-12-24', 'Hi', 1000, 0);
    const second = editJournalPage(first, '2026-12-24', 'Hi there', 11_000, 10_000);
    const third = editJournalPage(second, '2026-12-24', 'Hi there you', 200_000, 189_000);
    expect(third).toEqual({
      id: '2026-12-24',
      text: 'Hi there you',
      words: 3,
      writingMs: 10_000,
      startedAt: 1000,
      updatedAt: 200_000,
    });
  });

  it('gives a star at 100 words and at the goal', () => {
    expect([99, 100, 749, 750].map(words => getJournalStars(words, 750))).toEqual([0, 1, 1, 2]);
  });

  it('counts days in a row, with today still open', () => {
    const pages = [
      { id: '2026-12-21', words: 100 },
      { id: '2026-12-22', words: 90 },
      { id: '2026-12-23', words: 400 },
      { id: '2026-12-24', words: 20 },
    ];
    expect(getJournalStreak(pages, '2026-12-24')).toBe(1);
    expect(getJournalStreak([...pages.slice(0, 3), { id: '2026-12-24', words: 100 }], '2026-12-24')).toBe(2);
    expect(getJournalStreak(pages, '2026-12-25')).toBe(0);
    expect(getJournalDays(pages, '2026-12-24', 3).map(day => day.words)).toEqual([90, 400, 20]);
  });

  it('lists mentions of a person newest first, and linked tasks', () => {
    const pages = [
      page('2026-12-22', 'Lunch with [An](recupero://person/p1)\nNothing'),
      page('2026-12-24', '- [ ] Call [An](recupero://person/p1) [task](recupero://task/t1)'),
      page('2026-12-23', '[Minh](recupero://person/p12)'),
    ];
    expect(getPersonMentions(pages, 'p1')).toEqual([
      { date: '2026-12-24', snippet: 'Call An' },
      { date: '2026-12-22', snippet: 'Lunch with An' },
    ]);
    expect([...getJournalTaskIds(pages)]).toEqual(['t1']);
    expect(buildJournalMarkdown(pages).startsWith('# 2026-12-24\n\n- [ ] Call An\n')).toBe(true);
  });
});
