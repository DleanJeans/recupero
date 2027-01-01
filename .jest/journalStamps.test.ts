// @vitest-environment jsdom
import { EditorView } from '@codemirror/view';
import { createJournalEditor, type JournalEditor } from '../src/journal-editor/core';
import type { JournalEditorEvent } from '../src/journal-editor/messages';
import {
  countJournalWords,
  formatJournalStamp,
  formatStampRange,
  formatStampTime,
  journalGapPx,
  mergeJournalText,
  plainJournalLine,
  toPortableMarkdown,
} from '../src/utils/journal-text-utils';

const seconds = (hour: number, minute: number, day = 24) =>
  Math.floor(new Date(2026, 11, day, hour, minute).getTime() / 1000);

describe('journal line times', () => {
  const stamp = formatJournalStamp({ at: seconds(9, 47), place: 'Maple <Street>' });

  it('are no words, and show as text outside the app', () => {
    const line = `- Coffee on the walk${stamp}`;
    expect(countJournalWords(line)).toBe(4);
    expect(plainJournalLine(line)).toBe('Coffee on the walk');
    expect(toPortableMarkdown(line)).toBe('- Coffee on the walk (9:47 AM, Maple Street)');
  });

  it('show the date only outside the page day, and ranges once per half day', () => {
    expect(formatStampTime(seconds(9, 47), '2026-12-24')).toBe('9:47 AM');
    expect(formatStampTime(seconds(1, 5, 25), '2026-12-24')).toBe('1:05 AM');
    expect(formatStampTime(seconds(9, 47, 26), '2026-12-24')).toBe('Dec 26, 9:47 AM');
    expect(formatStampRange(seconds(8, 12), seconds(8, 15), '2026-12-24')).toBe('8:12 – 8:15 AM');
    expect(formatStampRange(seconds(11, 50), seconds(12, 5), '2026-12-24')).toBe('11:50 AM – 12:05 PM');
    expect(formatStampRange(seconds(8, 12), seconds(8, 12), '2026-12-24')).toBe('8:12 AM');
  });

  it('do not make sync keep a line twice', () => {
    expect(mergeJournalText(`- abc${stamp}`, `- abc def${stamp}`)).toBe(`- abc def${stamp}`);
    expect(mergeJournalText(`- abc${stamp}\n- two`, `- abc\n- two`)).toBe(`- abc${stamp}\n- two`);
    expect(mergeJournalText(`- abc${stamp}\n- x`, `- abc\n- y`)).toBe(`- abc${stamp}\n- x\n- y`);
  });
});

describe('journal line gaps', () => {
  it('grows with the time, from none up to a limit', () => {
    const after = (minutes: number) => journalGapPx(0, minutes * 60);
    expect([2, 5, 15, 42, 227, 480, 100_000].map(after)).toEqual([0, 0, 11, 21, 39, 46, 48]);
    expect(journalGapPx(undefined, 100)).toBe(0);
    expect(journalGapPx(1000, 10)).toBe(0);
  });
});

describe('journal editor times', () => {
  let events: JournalEditorEvent[] = [];
  let editor: JournalEditor;
  let parent: HTMLElement;

  const view = () => EditorView.findFromDOM(parent.querySelector('.cm-editor') as HTMLElement) as EditorView;
  const all = (selector: string) => [...parent.querySelectorAll<HTMLElement>(selector)];
  const doc = () => view().state.doc.toString();
  const settle = () => vi.advanceTimersByTime(300);
  const type = (text: string) => {
    const { head } = view().state.selection.main;
    view().dispatch({
      changes: { from: head, insert: text },
      selection: { anchor: head + text.length },
      userEvent: 'input.type',
    });
    settle();
  };
  const enter = () => {
    view().contentDOM.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    settle();
  };
  const at = (hour: number, minute: number) => vi.setSystemTime(new Date(2026, 11, 24, hour, minute));
  const here = (name: string | null) => editor.run({ type: 'places', here: name, icons: { Home: '🏠' } });
  const open = (text: string) => {
    editor.run({ type: 'init', key: '2026-12-24', text, refs: {}, rev: 1 });
    editor.run({ type: 'focus' });
    vi.advanceTimersByTime(20);
  };

  beforeEach(() => {
    vi.useFakeTimers();
    at(8, 12);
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

  const bare = () =>
    doc()
      .replace(/<!--at:\d+ ?/g, '{')
      .replace(/-->/g, '}');

  it('stamps each new line once, and typing stays in front of the time', () => {
    open('');
    here('Home');
    type('- ');
    expect(bare()).toBe('- ');
    type('Slept');
    at(8, 15);
    // The caret lands after the time, as a tap at the line's end would
    view().dispatch({ selection: { anchor: doc().length } });
    type(' well');
    expect(bare()).toBe('- Slept well{Home}');
    enter();
    type('Report first');
    expect(bare()).toBe('- Slept well{Home}\n- Report first{Home}');
    expect(all('.jr-time').map(el => el.textContent)).toEqual(['8:12 AM', '8:15 AM']);
    expect(all('.jr-place').map(el => el.textContent)).toEqual(['🏠 Home · 8:12 – 8:15 AM']);
  });

  it('heads each stay at a place', () => {
    open('');
    here('Home');
    type('one');
    enter();
    at(9, 47);
    here('Maple Street');
    type('two');
    expect(all('.jr-place').map(el => el.textContent)).toEqual(['🏠 Home · 8:12 AM', '📍 Maple Street · 9:47 AM']);
  });

  it('leaves lines written before alone', () => {
    open('- old line');
    here('Home');
    type(' and more');
    expect(doc()).toBe('- old line and more');
  });

  it('keeps the time with the first words when a line is split, and drops it from an emptied line', () => {
    open('');
    type('abcd');
    view().dispatch({ selection: { anchor: 2 } });
    enter();
    expect(bare()).toBe('ab{}\ncd');
    view().dispatch({ changes: { from: 0, to: 2 }, userEvent: 'delete' });
    expect(bare()).toBe('\ncd');
  });

  it('adds the place when it is found just after, and changes or removes it on request', () => {
    open('');
    type('hello');
    expect(bare()).toBe('hello{}');
    here('Home');
    expect(bare()).toBe('hello{Home}');
    all('.jr-place-button')[0].click();
    expect(events.at(-1)).toMatchObject({ type: 'stamp', positions: [0], heading: true });
    editor.run({ type: 'setStamps', positions: [0], place: 'Work' });
    expect(bare()).toBe('hello{Work}');
    editor.run({ type: 'setStamps', positions: [0], place: null, remove: true });
    expect(doc()).toBe('hello');
  });

  /** The extra space above each line, from its style. */
  const gaps = () => all('.cm-line').map(line => line.style.paddingTop);

  it('leaves more space the longer it was since the line before', () => {
    open('');
    type('one');
    enter();
    at(8, 15);
    type('two');
    enter();
    at(8, 57);
    type('three');
    expect(gaps()).toEqual(['', '', '22px']);
  });

  it('has the space on an empty line already, so the first letter moves nothing', () => {
    open('');
    type('one');
    at(12, 0);
    enter();
    expect(gaps()).toEqual(['', '40px']);
    type('two');
    expect(gaps()).toEqual(['', '40px']);
  });

  it('puts the space above the place heading when a new stay starts', () => {
    open('');
    here('Home');
    type('one');
    enter();
    at(9, 47);
    here('Maple Street');
    type('two');
    const headings = all('.jr-place');
    expect(headings.map(el => el.style.paddingTop)).toEqual(['', '42px']);
    expect(gaps()).toEqual(['', '']);
  });
});
