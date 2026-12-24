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

  it('reads a channel from the empty message box', () => {
    expect(readScreenName(screen('com.anthropic.aibo', { box: 'Message #\u2060recupero' }))).toBe('recupero');
    expect(readScreenName(screen('com.anthropic.aibo', { box: 'Message Claude Duet' }))).toBeUndefined();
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
