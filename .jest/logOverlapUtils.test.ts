import type { BehaviorEntry, LogEntry, LogSource } from '../src/types/behavior';
import { mergeCloseAutoLogs, mergeTrackedSessionsIntoLogs } from '../src/utils/app-usage-utils';
import { countOverlapsOnce, OVERLAPS_COUNT_ONCE_FROM } from '../src/utils/log-overlap-utils';
import { getLogPlatforms } from '../src/utils/log-platform-utils';

const MIN = 60_000;
const T = OVERLAPS_COUNT_ONCE_FROM;
const log = (id: string, start: number, end: number, source: LogSource, extra: Partial<LogEntry> = {}): LogEntry => ({
  id,
  timestamp: T + start * MIN,
  endTimestamp: T + end * MIN,
  metadata: {},
  source,
  ...extra,
});
const times = (logs: LogEntry[]) =>
  logs.map(l => [l.id, (l.timestamp - T) / MIN, ((l.endTimestamp as number) - T) / MIN]);
const once = (
  logs: LogEntry[],
  options?: Parameters<typeof countOverlapsOnce>[1],
  subs?: BehaviorEntry['subBehaviors'],
) => countOverlapsOnce({ logs, subBehaviors: subs }, options);

describe('countOverlapsOnce', () => {
  it('joins phone and computer time at once into one log with both platforms', () => {
    const result = once([log('w', 28, 55, 'browser-visit'), log('a', 0, 38, 'app-usage')]);
    expect(times(result)).toEqual([['a', 0, 55]]);
    expect(getLogPlatforms(result[0])).toEqual(['android', 'website']);
  });
  it('gives the same log on every device, whatever the order', () => {
    const logs = [log('a', 0, 38, 'app-usage'), log('w', 28, 55, 'browser-visit'), log('m', 50, 60, 'mac-app')];
    expect(once([...logs].reverse())).toEqual(once(logs));
    expect(times(once(logs))).toEqual([['a', 0, 60]]);
  });
  it('changes nothing the second time, or when nothing overlaps', () => {
    const joined = once([log('a', 0, 38, 'app-usage'), log('w', 28, 55, 'browser-visit')]);
    expect(once(joined)).toBe(joined);
    const apart = [log('a', 0, 10, 'app-usage'), log('w', 10, 20, 'browser-visit')];
    expect(once(apart)).toBe(apart);
  });
  it('takes a copy that cloud sync brought back into the joined log again', () => {
    const joined = once([log('a', 0, 38, 'app-usage'), log('w', 28, 55, 'browser-visit')]);
    expect(once([...joined, log('w', 28, 55, 'browser-visit')])).toEqual(joined);
  });
  it('leaves older logs, hand-made logs and logs the user touched alone', () => {
    const cases = [
      [log('a', -90, -50, 'app-usage'), log('w', -60, -40, 'browser-visit')],
      [log('a', 0, 38, 'app-usage'), { ...log('h', 28, 55, 'app-usage'), source: undefined }],
      [log('a', 0, 38, 'app-usage', { editedAt: 1 }), log('w', 28, 55, 'browser-visit')],
      [log('a', 0, 38, 'app-usage'), log('w', 28, 55, 'browser-visit', { metadata: { notes: 'x' } })],
    ];
    for (const logs of cases) expect(once(logs)).toBe(logs);
    const logs = [log('a', 0, 38, 'app-usage'), log('w', 28, 55, 'browser-visit')];
    expect(once(logs, { protectedIds: new Set(['w']) })).toBe(logs);
  });
  it('joins moved logs of any date, but not old overlaps that were already there', () => {
    const logs = [
      log('a', -200, -160, 'app-usage'),
      log('w', -170, -150, 'browser-visit'),
      log('x', -100, -60, 'app-usage'),
      log('y', -70, -50, 'browser-visit'),
    ];
    expect(times(once(logs, { movedIds: new Set(['y']) }))).toEqual([
      ['a', -200, -160],
      ['w', -170, -150],
      ['x', -100, -50],
    ]);
  });
});

describe('countOverlapsOnce with sub-behaviors', () => {
  const subs = [{ id: 's', name: 'Work', xp: true }];
  it('takes the app time out of the website logs and keeps the app logs and tags', () => {
    const logs = [
      log('w', 0, 60, 'browser-visit'),
      log('a', 20, 30, 'app-usage', { subId: 's' }),
      log('b', 50, 70, 'app-usage'),
    ];
    const result = once(logs, undefined, subs);
    expect(times(result).sort((x, y) => Number(x[1]) - Number(y[1]))).toEqual([
      ['w', 0, 20],
      ['a', 20, 30],
      [`w~${T + 30 * MIN}`, 30, 50],
      ['b', 50, 70],
    ]);
    expect(result.find(l => l.id === 'a')?.subId).toBe('s');
    expect(once(result, undefined, subs)).toBe(result);
  });
  it('gives the same pieces when the visit is read again in full', () => {
    const start = [log('w', 0, 60, 'browser-visit'), log('a', 20, 30, 'app-usage')];
    const first = once(start, undefined, subs);
    const again = once(
      first.map(l => (l.id === 'w' ? { ...l, endTimestamp: T + 60 * MIN } : l)),
      undefined,
      subs,
    );
    expect(times(again).sort()).toEqual(times(first).sort());
  });
  it('drops a visit the app covers whole', () => {
    expect(times(once([log('w', 5, 10, 'site-visit'), log('a', 0, 30, 'app-usage')], undefined, subs))).toEqual([
      ['a', 0, 30],
    ]);
  });
});

describe('logs with more than one source', () => {
  const joined = log('a', 0, 55, 'app-usage', { sources: ['app-usage', 'browser-visit'] });
  it('is not logged again when either device reads the same time again', () => {
    for (const source of ['app-usage', 'browser-visit'] as const) {
      const { changed } = mergeTrackedSessionsIntoLogs(
        [joined],
        [{ start: T + 28 * MIN, end: T + 55 * MIN }],
        0,
        () => 'n',
        {
          source,
        },
      );
      expect(changed).toBe(false);
    }
  });
  it('keeps both platforms when a close log joins it', () => {
    const { logs } = mergeCloseAutoLogs([log('b', 56, 60, 'browser-visit'), joined], 3 * MIN);
    expect(times(logs)).toEqual([['a', 0, 60]]);
    expect(getLogPlatforms(logs[0])).toEqual(['android', 'website']);
  });
  it('shows one globe for the website, on the phone or a computer, and nothing for other logs', () => {
    expect(getLogPlatforms({ source: 'site-visit', sources: ['browser-visit', 'site-visit'] })).toEqual(['website']);
    expect(getLogPlatforms({ source: 'mac-app' })).toEqual(['mac']);
    expect(getLogPlatforms({ source: 'place' })).toEqual([]);
    expect(getLogPlatforms({})).toEqual([]);
  });
});
