// @vitest-environment jsdom
import { createJournalEditor, type JournalEditor } from '../src/journal-editor/core';
import type { JournalEditorEvent } from '../src/journal-editor/messages';
import type { JournalRefs } from '../src/types/journal';
import { buildJournalRef, getJournalWordItems, getPagePeople } from '../src/utils/journal-ref-utils';
import {
  countJournalWords,
  findJournalLinks,
  findTypedPronoun,
  formatJournalLink,
  plainJournalLine,
} from '../src/utils/journal-text-utils';
import { getPersonMentions } from '../src/utils/journal-utils';

const SHE = '[She](recupero://person/p1?as)';
const REFS: JournalRefs = { 'person/p1': { label: 'Mom', icon: '👩' } };
const TARGETS = {
  tasks: [],
  behaviors: [],
  people: [
    { id: 'p1', name: 'Mom', nicknames: '', emoji: 'https://example.com/mom.png crop:0.5,0.4,1.5' },
    { id: 'p2', name: 'Alex', nicknames: '', emoji: '🧑' },
  ],
} as never;
const OPTIONS = { today: '2026-12-24', hidePrivate: false };

describe('word links in the text', () => {
  it('keeps the written word, with or without a log id', () => {
    expect(formatJournalLink('person', 'p1', 'She', undefined, true)).toBe(SHE);
    const walk = formatJournalLink('behavior', 'b1', 'got air', 'l1', true);
    expect(findJournalLinks(walk)[0]).toMatchObject({ id: 'b1', logId: 'l1', word: true, label: 'got air' });
    expect(plainJournalLine(`${SHE} called`, () => 'Mom')).toBe('She called');
    expect(countJournalWords(`${SHE} called`)).toBe(2);
    expect(findJournalLinks('[Mom](recupero://person/p1)')[0].word).toBeUndefined();
  });

  it("counts as the person's mention", () => {
    const pages = [{ id: '2026-12-24', text: `${SHE} called\nnothing` }] as never;
    expect(getPersonMentions(pages, 'p1', () => 'Mom')).toEqual([{ date: '2026-12-24', snippet: 'She called' }]);
    expect(getPersonMentions(pages, 'p', () => 'Mom')).toEqual([]);
  });

  it('finds a pronoun only as a whole word at the end', () => {
    expect(findTypedPronoun('I rang her ')).toEqual({ at: 7, word: 'her' });
    expect(findTypedPronoun('He')).toEqual({ at: 0, word: 'He' });
    expect(findTypedPronoun('the')).toBeUndefined();
    expect(findTypedPronoun('her day')).toBeUndefined();
  });

  it('offers the people of the page first, and draws a photo', () => {
    const text = '[Mom](recupero://person/p1) then [Alex](recupero://person/p2)';
    expect(getPagePeople(text, TARGETS['people']).map(person => person.id)).toEqual(['p2', 'p1']);
    expect(getJournalWordItems('her', '', text, TARGETS, OPTIONS)[0].id).toBe('p2');
    expect(buildJournalRef('person', 'p1', TARGETS, OPTIONS).image).toEqual({
      uri: 'https://example.com/mom.png',
      x: 0.5,
      y: 0.4,
      zoom: 1.5,
    });
  });
});

describe('word links in the editor', () => {
  let events: JournalEditorEvent[];
  let editor: JournalEditor;
  let parent: HTMLElement;
  const one = (selector: string) => parent.querySelector(selector) as HTMLElement;
  const button = (label: string) =>
    [...parent.querySelectorAll<HTMLElement>('.jr-bubble button')].find(item => item.textContent === label);
  const last = <T extends JournalEditorEvent['type']>(type: T) =>
    events.filter(event => event.type === type).at(-1) as Extract<JournalEditorEvent, { type: T }> | undefined;
  const text = () => {
    vi.advanceTimersByTime(300);
    return last('change')?.text;
  };
  const open = (value: string) => {
    editor.run({ type: 'init', key: '2026-12-24', text: value, refs: REFS, rev: 1 });
    editor.run({ type: 'focus' });
    vi.advanceTimersByTime(20);
  };

  beforeEach(() => {
    vi.useFakeTimers();
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    events = [];
    parent = document.body.appendChild(document.createElement('div'));
    editor = createJournalEditor(parent, event => events.push(event));
  });
  afterEach(() => {
    editor.destroy();
    parent.remove();
    vi.useRealTimers();
  });

  it('shows the word with the icon, and the name in a bubble', () => {
    open(`${SHE} called`);
    expect(one('.jr-word').textContent).toBe('👩 She');
    one('.jr-word').click();
    expect(one('.jr-bubble-name').textContent).toBe('👩 Mom');
    button('Open')?.click();
    expect(last('go')?.link.id).toBe('p1');
    expect(last('open')).toBeUndefined();
  });

  it('turns a word into the name, or unlinks it', () => {
    open(`${SHE} called`);
    one('.jr-word').click();
    button('Show name')?.click();
    expect(text()).toContain('[Mom](recupero://person/p1) called');
    editor.run({ type: 'init', key: '2026-12-24', text: `${SHE} called`, refs: REFS, rev: 2 });
    one('.jr-word').click();
    button('Unlink')?.click();
    expect(text()).toContain('She called');
    expect(text()).not.toContain('recupero://');
  });

  it('reports a typed pronoun and links it', () => {
    open('I rang her');
    const word = last('caret')?.word;
    expect(word).toEqual({ from: 7, to: 10, text: 'her' });
    const link = formatJournalLink('person', 'p1', 'her', undefined, true);
    editor.run({ type: 'linkWord', from: 7, to: 10, text: 'her', link });
    expect(text()).toContain(`I rang ${link}`);
  });
});
