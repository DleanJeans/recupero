// @vitest-environment jsdom
import { createJournalEditor, type JournalEditor } from '../src/journal-editor/core';
import type { JournalEditorEvent } from '../src/journal-editor/messages';
import type { JournalRefs } from '../src/types/journal';

const REFS: JournalRefs = {
  'task/t1': { label: 'Buy rice', icon: '✅', note: 'Today', done: false },
  'behavior/b1': { label: 'Running', icon: '🏃' },
  'person/p1': { label: 'An', icon: '👩' },
};

let events: JournalEditorEvent[] = [];
let editor: JournalEditor;
let parent: HTMLElement;

const content = () => parent.querySelector('.cm-content') as HTMLElement;
const all = (selector: string) => [...parent.querySelectorAll<HTMLElement>(selector)];
const last = <T extends JournalEditorEvent['type']>(type: T) =>
  events.filter(event => event.type === type).at(-1) as Extract<JournalEditorEvent, { type: T }> | undefined;
const press = (key: string) =>
  content().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
/** The page as the app would save it. */
const text = () => {
  vi.advanceTimersByTime(300);
  return last('change')?.text;
};
const open = (value: string, refs = REFS) => {
  editor.run({ type: 'init', key: '2026-12-24', text: value, refs, rev: 1 });
  editor.run({ type: 'focus' });
  // CodeMirror notices focus a moment later
  vi.advanceTimersByTime(20);
};

beforeEach(() => {
  vi.useFakeTimers();
  // jsdom has no layout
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

describe('journal editor', () => {
  it('says it is ready and draws boxes, names and headings', () => {
    expect(events[0]).toEqual({ type: 'ready' });
    open(
      '# Day\n- [ ] Buy [task](recupero://task/t1)\n[] plain\n- item\nMet [old name](recupero://person/p1) **bold**',
    );
    expect(all('.jr-box')).toHaveLength(2);
    expect(all('.jr-bullet')).toHaveLength(1);
    expect(all('.jr-tag')[0].textContent).toBe('✅ Today');
    expect(all('.jr-person')[0].textContent).toBe('👩 An');
    expect(all('.jr-h1')[0].textContent).toBe('Day');
    expect(all('.jr-bold')[0].textContent).toBe('bold');
    expect(last('change')).toBeUndefined();
  });

  it('ticks a plain box itself and sends the text', () => {
    open('- [ ] Water plants');
    all('.jr-box')[0].click();
    expect(text()).toBe('- [x] Water plants');
    expect(all('.jr-box.jr-on')).toHaveLength(1);
    expect(last('toggle')).toBeUndefined();
  });

  it('asks the app about a box tied to a task, and follows the task', () => {
    open('- [ ] Buy [task](recupero://task/t1)');
    all('.jr-box')[0].click();
    expect(last('toggle')).toMatchObject({ pos: 0, on: true, link: { type: 'task', id: 't1' } });
    editor.run({ type: 'refs', refs: { ...REFS, 'task/t1': { ...REFS['task/t1'], done: true } } });
    expect(text()).toBe('- [x] Buy [task](recupero://task/t1)');
    expect(all('.jr-tag')[0].textContent).toBe('✓ Done');
  });

  it('remembers the log of a ticked behavior and forgets it when unticked', () => {
    open('- [ ] [Running](recupero://behavior/b1)');
    all('.jr-box')[0].click();
    editor.run({ type: 'tick', pos: 0, on: true, logId: 'log-1' });
    expect(text()).toBe('- [x] [Running](recupero://behavior/b1?log=log-1)');
    all('.jr-box')[0].click();
    expect(last('toggle')).toMatchObject({ on: false, link: { logId: 'log-1' } });
    editor.run({ type: 'tick', pos: 0, on: false });
    expect(text()).toBe('- [ ] [Running](recupero://behavior/b1)');
  });

  it('goes on with a checklist on Enter and ends it on an empty line', () => {
    open('- [x] One');
    press('Enter');
    expect(text()).toBe('- [x] One\n- [ ] ');
    press('Enter');
    expect(text()).toBe('- [x] One\n');
    open('9. nine');
    press('Enter');
    expect(text()).toBe('9. nine\n10. ');
  });

  it('reports the checkbox line being written until it is tied to a task', () => {
    open('- [ ] Call the dentist');
    expect(last('caret')).toMatchObject({ line: { pos: 0, text: 'Call the dentist' }, at: null });
    editor.run({ type: 'tagLine', pos: 0, link: '[task](recupero://task/t1)' });
    expect(text()).toBe('- [ ] Call the dentist [task](recupero://task/t1)');
    expect(last('caret')?.line).toBeNull();
  });

  it('reports an "@" query and puts the picked name in its place', () => {
    open('Met @An');
    expect(last('caret')?.at).toEqual({ from: 4, query: 'An' });
    editor.run({ type: 'list', open: true });
    press('ArrowDown');
    press('Enter');
    expect(events.filter(event => event.type === 'listKey').map(event => event.key)).toEqual(['down', 'enter']);
    editor.run({ type: 'insert', from: 4, link: '[An](recupero://person/p1)' });
    expect(text()).toBe('Met [An](recupero://person/p1) ');
    expect(last('caret')?.at).toBeNull();
  });

  it('leaves e-mail addresses alone, and Escape closes the list', () => {
    open('me@home');
    expect(last('caret')?.at).toBeNull();
    open('Hi @an');
    editor.run({ type: 'list', open: true });
    press('Escape');
    expect(last('caret')?.at).toBeNull();
    press('Enter');
    expect(text()).toBe('Hi @an\n');
  });

  it('switches line marks with the toolbar', () => {
    open('Milk');
    editor.run({ type: 'tool', tool: 'box' });
    expect(text()).toBe('- [ ] Milk');
    editor.run({ type: 'tool', tool: 'heading' });
    expect(text()).toBe('## Milk');
    editor.run({ type: 'tool', tool: 'heading' });
    expect(text()).toBe('Milk');
    editor.run({ type: 'tool', tool: 'at' });
    expect(text()).toBe('Milk @');
  });

  it('indents and deindents the lines with the toolbar, keeping their marks', () => {
    open('- one\n- two');
    editor.run({ type: 'tool', tool: 'indent' });
    expect(text()).toBe('- one\n  - two');
    expect(all('.jr-indented')).toHaveLength(1);
    expect(all('.jr-bullet')).toHaveLength(2);
    editor.run({ type: 'tool', tool: 'box' });
    expect(text()).toBe('- one\n  - [ ] two');
    editor.run({ type: 'tool', tool: 'list' });
    expect(text()).toBe('- one\n  - two');
    editor.run({ type: 'tool', tool: 'outdent' });
    editor.run({ type: 'tool', tool: 'outdent' });
    expect(text()).toBe('- one\n- two');
  });

  it('leaves headings unindented', () => {
    open('## Day');
    editor.run({ type: 'tool', tool: 'indent' });
    expect(all('.jr-indented')).toHaveLength(0);
    editor.run({ type: 'tool', tool: 'list' });
    editor.run({ type: 'tool', tool: 'indent' });
    editor.run({ type: 'tool', tool: 'heading' });
    expect(text()).toBe('## Day');
  });

  it('takes text from sync without sending it back, and marks later typing with it', () => {
    open('one');
    editor.run({ type: 'text', text: 'one\ntwo', rev: 2 });
    vi.advanceTimersByTime(300);
    expect(last('change')).toBeUndefined();
    editor.run({ type: 'tool', tool: 'list' });
    vi.advanceTimersByTime(300);
    expect(last('change')).toMatchObject({ rev: 2, key: '2026-12-24' });
  });

  it('sends the last words of a page before opening another', () => {
    open('- [ ] a');
    all('.jr-box')[0].click();
    editor.run({ type: 'init', key: '2026-12-23', text: 'other', refs: {}, rev: 2 });
    expect(last('change')).toMatchObject({ key: '2026-12-24', text: '- [x] a' });
  });

  it('unlinks a name and shows deleted items in grey', () => {
    open('[An](recupero://person/p1) [Gone](recupero://person/p9)', {
      ...REFS,
      'person/p9': { label: '', icon: '', gone: true },
    });
    expect(all('.jr-gone')[0].textContent).toBe('Gone');
    all('.jr-person')[0].click();
    expect(last('open')).toMatchObject({ pos: 0, link: { id: 'p1' } });
    editor.run({ type: 'unlink', pos: 0, label: 'An' });
    expect(text()).toBe('An [Gone](recupero://person/p9)');
  });
});
