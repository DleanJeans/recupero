import type { LogEntry } from '../src/types/behavior';
import { imageIcon } from '../src/utils/icon-utils';
import {
  applySubMarksToLogs,
  buildOverlaySubs,
  getSubColor,
  OTHER_SUB_ID,
  splitLogAt,
} from '../src/utils/sub-behavior-utils';

const MIN = 60_000;
const auto = (id: string, start: number, end: number, extra: Partial<LogEntry> = {}): LogEntry => ({
  id,
  timestamp: start * MIN,
  endTimestamp: end * MIN,
  metadata: {},
  source: 'app-usage',
  ...extra,
});
const mark = (t: number, subId: string) => ({ timestamp: t * MIN, packageName: 'com.claude', subId });
let n = 0;
const newId = () => `new-${++n}`;
const subs = new Set(['rec', 'lyr', 'oth']);

describe('applySubMarksToLogs', () => {
  beforeEach(() => {
    n = 0;
  });

  it('tags a log with the sub active at its start', () => {
    const { logs, changed } = applySubMarksToLogs([auto('a', 10, 40)], [mark(5, 'rec')], subs, 0, newId);
    expect(changed).toBe(true);
    expect(logs).toEqual([
      expect.objectContaining({ id: 'a', subId: 'rec', timestamp: 10 * MIN, endTimestamp: 40 * MIN }),
    ]);
  });

  it('cuts a log where the sub was switched', () => {
    const { logs } = applySubMarksToLogs([auto('a', 10, 40)], [mark(10, 'rec'), mark(30, 'lyr')], subs, 0, newId);
    expect(logs.map(l => [l.id, l.subId, l.timestamp / MIN, (l.endTimestamp ?? 0) / MIN])).toEqual([
      ['a', 'rec', 10, 30],
      ['new-1', 'lyr', 30, 40],
    ]);
  });

  it('is stable when run again', () => {
    const first = applySubMarksToLogs([auto('a', 10, 40)], [mark(10, 'rec'), mark(30, 'lyr')], subs, 0, newId);
    const second = applySubMarksToLogs(first.logs, [mark(10, 'rec'), mark(30, 'lyr')], subs, 0, newId);
    expect(second.changed).toBe(false);
    expect(second.logs).toBe(first.logs);
  });

  it('joins pieces when a switch goes back to the same sub', () => {
    const { logs } = applySubMarksToLogs([auto('a', 10, 40)], [mark(10, 'rec'), mark(20, 'rec')], subs, 0, newId);
    expect(logs).toHaveLength(1);
    expect(logs[0].subId).toBe('rec');
  });

  it('leaves manual, edited and older logs alone', () => {
    const logs = [
      auto('manual', 10, 20, { source: undefined }),
      auto('edited', 10, 20, { editedAt: 1, subId: 'oth' }),
      auto('old', 1, 2, { subId: 'lyr' }),
    ];
    const result = applySubMarksToLogs(logs, [mark(0, 'rec')], subs, 5 * MIN, newId);
    expect(result.changed).toBe(false);
  });

  it('keeps an existing tag when no mark covers the log', () => {
    const { changed } = applySubMarksToLogs([auto('a', 10, 20, { subId: 'lyr' })], [mark(30, 'rec')], subs, 0, newId);
    expect(changed).toBe(false);
  });

  it('ignores marks for removed subs', () => {
    const { changed } = applySubMarksToLogs([auto('a', 10, 20)], [mark(5, 'gone')], subs, 0, newId);
    expect(changed).toBe(false);
  });
});

describe('splitLogAt', () => {
  it('splits inside the log only', () => {
    const log = auto('a', 10, 40);
    expect(splitLogAt(log, 10 * MIN, 'b')).toBeUndefined();
    const parts = splitLogAt(log, 25 * MIN, 'b');
    expect(parts?.map(p => [p.id, p.timestamp / MIN, (p.endTimestamp ?? 0) / MIN])).toEqual([
      ['a', 10, 25],
      ['b', 25, 40],
    ]);
  });
});

describe('getSubColor', () => {
  it('gives XP subs palette colours and time-only subs grey', () => {
    const behavior = {
      subBehaviors: [
        { id: 'rec', name: 'Recupero', xp: true },
        { id: 'oth', name: 'Others', xp: false },
        { id: 'lyr', name: 'Lyricsionary', xp: true },
      ],
    };
    expect(getSubColor(behavior, 'rec')).toBe('#4ADE80');
    expect(getSubColor(behavior, 'oth')).toBe('#A3A3A3');
    expect(getSubColor(behavior, 'lyr')).toBe('#C084FC');
  });
});

describe('buildOverlaySubs images', () => {
  const behavior = {
    id: 'b',
    subBehaviors: [
      { id: 'a', name: 'Recupero', icon: imageIcon('https://x.test/a.png') },
      { id: 'b', name: 'Other', icon: '🔧' },
    ],
    logs: [],
  } as never;

  it('passes the image path only for subs whose icon is not an emoji', () => {
    const subs = buildOverlaySubs(
      behavior,
      () => undefined,
      icon => `/cache/${icon.length}`,
    );
    expect(subs[0].image).toEqual(expect.stringContaining('/cache/'));
    expect(subs[1].image).toBeUndefined();
    expect(subs[1].emoji).toBe('🔧');
  });
});

describe('built-in Other sub', () => {
  const withSubs = (names: string[]) =>
    ({ id: 'b', subBehaviors: names.map((name, i) => ({ id: `s${i}`, name })), logs: [] }) as never;

  it('adds an Other chip last when the behavior has subs', () => {
    const subs = buildOverlaySubs(withSubs(['Recupero', 'Lyricsionary']), () => undefined);
    expect(subs.map(s => s.label)).toEqual(['Recupero', 'Lyricsionary', 'Other']);
    expect(subs[2].id).toBe(OTHER_SUB_ID);
  });

  it('does not add a second one when a sub is already called Other', () => {
    expect(buildOverlaySubs(withSubs(['Recupero', 'other']), () => undefined)).toHaveLength(2);
  });

  it('an Other mark clears the sub tag on the log', () => {
    const log = {
      id: 'a',
      timestamp: 10 * 60_000,
      endTimestamp: 40 * 60_000,
      metadata: {},
      source: 'app-usage',
      subId: 'rec',
    } as never;
    const marks = [{ timestamp: 5 * 60_000, packageName: 'com.claude', subId: OTHER_SUB_ID }];
    const { logs } = applySubMarksToLogs([log], marks, new Set(['rec', OTHER_SUB_ID]), 0, () => 'x');
    expect(logs).toHaveLength(1);
    expect(logs[0].subId).toBeUndefined();
  });
});
