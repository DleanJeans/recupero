import type { ReadingTestLabel, ReadingTestScreen } from '../src/types/reading-test';
import {
  formatReadingTestReport,
  hideNames,
  parseReadingTest,
  readScreenName,
  summarizeReadingTest,
} from '../src/utils/reading-test-utils';

const label = (partial: Partial<ReadingTestLabel>): ReadingTestLabel => ({
  id: '',
  cls: 'TextView',
  text: null,
  desc: null,
  top: 150,
  left: 150,
  heading: false,
  tap: false,
  ...partial,
});

const screen = (p: string, partial: Partial<ReadingTestScreen> = {}): ReadingTestScreen => ({
  t: 1,
  p,
  v: '1.0',
  labels: [],
  box: null,
  lists: 1,
  ...partial,
});

describe('readScreenName', () => {
  it('reads the WhatsApp chat title by its view id', () => {
    const labels = [
      label({ id: 'conversation_contact_name', text: 'Mai Anh' }),
      label({ id: 'conversation_contact_status', text: 'online' }),
    ];
    expect(readScreenName(screen('com.whatsapp', { labels }))).toBe('Mai Anh');
    expect(readScreenName(screen('com.whatsapp', { labels: [label({ text: 'WhatsApp' })] }))).toBeUndefined();
  });

  it('reads the Messenger title with and without a status', () => {
    const read = (desc: string, tap = true) =>
      readScreenName(
        screen('com.facebook.orca', { labels: [label({ desc: 'Back', tap: true }), label({ desc, tap })] }),
      );
    expect(read('Mai Anh, Thread details')).toBe('Mai Anh');
    expect(read('Mai Anh, Active 2 hours ago, Thread details')).toBe('Mai Anh');
    expect(read('Linh, Minh, Thread details')).toBe('Linh, Minh');
    expect(read('Thread details')).toBeUndefined();
    expect(read('Video call')).toBeUndefined();
  });

  it('reads a Claude project page, but not a chat or thread title', () => {
    const read = (labels: ReadingTestLabel[]) => readScreenName(screen('com.anthropic.claude', { labels }));
    const back = label({ cls: 'Button', desc: 'Go back', tap: true });
    const overview = label({ cls: 'View', desc: 'Open overview' });
    expect(read([back, label({ text: 'App: Garden' }), overview])).toBe('App: Garden');
    expect(read([back, label({ text: 'Fix the gate', heading: true })])).toBeUndefined();
    expect(read([back, overview])).toBeUndefined();
  });

  it('reads a Claude Duet channel from its title, and from its threads', () => {
    const read = (labels: ReadingTestLabel[]) => readScreenName(screen('com.anthropic.aibo', { labels }));
    const title = label({ cls: 'Button', desc: '\u2068garden\u2069 channel', heading: true, tap: true });
    const top = label({ cls: 'View', desc: 'garden', top: 0, left: 6 });
    expect(read([title])).toBe('garden');
    expect(read([label({ text: 'Fix the gate', heading: true }), top])).toBe('garden');
    expect(read([label({ cls: 'View', desc: 'Close sheet', top: 0, tap: true })])).toBeUndefined();
    expect(read([label({ text: 'Claude Duet' })])).toBeUndefined();
    expect(read([label({ cls: 'View', desc: 'Everything', top: 0, left: 6 })])).toBeUndefined();
    expect(read([label({ cls: 'View', desc: 'Thinking it through', top: 0, left: 0 })])).toBeUndefined();
  });
});

describe('hideNames', () => {
  it('hides names and numbers but keeps app words and shape', () => {
    expect(hideNames('Mai Anh, Active 2 hours ago, Thread details')).toBe(
      '••• •••, Active • hours ago, Thread details',
    );
    expect(hideNames('Đặng Văn 0905')).toBe('•••• ••• ••••');
  });
});

describe('formatReadingTestReport', () => {
  it('never shows a name from a chat app, but shows Claude titles', () => {
    const report = formatReadingTestReport([
      screen('com.whatsapp', { labels: [label({ id: 'conversation_contact_name', text: 'Mai Anh' })] }),
      screen('com.facebook.orca', { labels: [label({ desc: 'Mai Anh, Thread details', tap: true })] }),
      screen('com.anthropic.claude', { labels: [label({ text: 'Overlay bug' })] }),
    ]);
    expect(report).not.toMatch(/Mai|Anh/);
    expect(report).toContain('conversation_contact_name');
    expect(report).toContain('"Overlay bug"');
    expect(report).toContain('Claude Duet\nnothing seen');
  });
});

describe('summarizeReadingTest', () => {
  it('lists each name once and keeps unread screens apart', () => {
    const [whatsapp, , claude] = summarizeReadingTest([
      screen('com.whatsapp', { labels: [label({ id: 'conversation_contact_name', text: 'Mai Anh' })] }),
      screen('com.whatsapp', { t: 2, labels: [label({ id: 'conversation_contact_name', text: 'Mai Anh' })] }),
      screen('com.anthropic.claude', { labels: [label({ text: 'Overlay bug' })] }),
    ]);
    expect(whatsapp).toMatchObject({ screens: 2, names: ['Mai Anh'], others: [] });
    expect(claude).toMatchObject({ screens: 1, names: [], others: ['Overlay bug'] });
  });
});

describe('parseReadingTest', () => {
  it('survives an empty or broken value', () => {
    expect(parseReadingTest('')).toEqual({ until: 0, screens: [] });
    expect(parseReadingTest('{"until":5}')).toEqual({ until: 5, screens: [] });
  });
});
