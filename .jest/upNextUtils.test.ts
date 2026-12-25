import type { UpNextItem } from '../src/store/up-next-store';
import type { BehaviorEntry, LogEntry } from '../src/types/behavior';
import {
  buildUpNextItems,
  formatQueueDelay,
  getNewQueueingLogs,
  getQueueTargets,
  getVisibleUpNext,
  isUpNextOver,
  nextQueueDelay,
} from '../src/utils/up-next-utils';

const MIN = 60_000;
const NOW = new Date(2026, 11, 25, 18, 50).getTime();
const YESTERDAY = NOW - 24 * 60 * MIN;

const log = (id: string, timestamp: number, extra: Partial<LogEntry> = {}): LogEntry => ({ id, timestamp, ...extra });
const behavior = (id: string, extra: Partial<BehaviorEntry> = {}) =>
  ({ id, name: id, type: 'desirable', logs: [], ...extra }) as unknown as BehaviorEntry;

const dinnerLog = log('d1', NOW);
const dinner = behavior('dinner', {
  logs: [dinnerLog],
  queueNext: {
    items: [
      { behaviorId: 'dishes', delayMin: 0 },
      { behaviorId: 'vitamins', delayMin: 30 },
    ],
    skipIfDone: true,
  },
});
const dishes = behavior('dishes');
const vitamins = behavior('vitamins');
const all = [dinner, dishes, vitamins];
const queue = (behaviors = all, waiting: UpNextItem[] = []) =>
  buildUpNextItems(dinner, dinnerLog, behaviors, waiting, NOW);

describe('queue delays', () => {
  it('cycles through the options and starts over', () => {
    expect(nextQueueDelay(0)).toBe(15);
    expect(nextQueueDelay(120)).toBe(0);
  });

  it('names them', () => {
    expect([0, 15, 60, 120].map(formatQueueDelay)).toEqual(['Right away', 'in 15 min', 'in 1 h', 'in 2 h']);
  });
});

describe('getQueueTargets', () => {
  it('leaves out behaviours done today, but not ones done yesterday', () => {
    const done = behavior('dishes', { logs: [log('x', NOW - 60 * MIN)] });
    const old = behavior('vitamins', { logs: [log('y', YESTERDAY)] });
    expect(getQueueTargets(dinner, [dinner, done, old], NOW).map(t => t.behavior.id)).toEqual(['vitamins']);
  });

  it('keeps behaviours done today when that is off', () => {
    const always = behavior('dinner', {
      queueNext: { items: [{ behaviorId: 'dishes', delayMin: 0 }], skipIfDone: false },
    });
    const done = behavior('dishes', { logs: [log('x', NOW)] });
    expect(getQueueTargets(always, [always, done], NOW)).toHaveLength(1);
  });

  it('leaves out deleted and archived behaviours', () => {
    expect(getQueueTargets(dinner, [dinner, behavior('dishes', { archivedAt: 1 })], NOW)).toEqual([]);
  });
});

describe('buildUpNextItems', () => {
  it('counts the wait from the end of the log', () => {
    expect(queue().map(item => [item.id, item.readyAt - NOW])).toEqual([
      ['d1:dishes', 0],
      ['d1:vitamins', 30 * MIN],
    ]);
  });

  it('queues nothing for a log of another day', () => {
    expect(buildUpNextItems(dinner, log('old', YESTERDAY), all, [], NOW)).toEqual([]);
  });

  it('does not queue what is already waiting, unless the log that queued it was deleted', () => {
    const waiting = queue().map(item => ({ ...item, afterLogId: 'd0', id: `d0:${item.behaviorId}` }));
    expect(queue(all, waiting)).toHaveLength(2);
    const both = [{ ...dinner, logs: [log('d0', NOW - MIN), dinnerLog] }, dishes, vitamins];
    expect(queue(both, waiting)).toEqual([]);
  });
});

describe('getNewQueueingLogs', () => {
  it('finds new hand-made logs of behaviours that queue others', () => {
    const before = [{ ...dinner, logs: [] }, dishes];
    expect(getNewQueueingLogs(before, all).map(entry => entry.log.id)).toEqual(['d1']);
    expect(getNewQueueingLogs(all, all)).toEqual([]);
  });

  it('ignores tracked logs', () => {
    const tracked = { ...dinner, logs: [log('d1', NOW, { source: 'app-usage' })] };
    expect(getNewQueueingLogs([{ ...dinner, logs: [] }], [tracked])).toEqual([]);
  });
});

describe('isUpNextOver', () => {
  const [item] = queue();

  it('ends once logged, also when the log form rounded the time down to the minute', () => {
    expect(isUpNextOver(item, all, NOW)).toBe(false);
    const queuedLate = { ...item, queuedAt: NOW + 40_000 };
    const done = behavior('dishes', { logs: [log('x', NOW)] });
    expect(isUpNextOver(queuedLate, [dinner, done], NOW + MIN)).toBe(true);
  });

  it('ends for a behaviour logged together with the one that queued it, an hour back', () => {
    const at = NOW - 60 * MIN;
    const source = { ...dinner, logs: [log('d1', at)] };
    const stacked = behavior('dishes', { logs: [log('x', at)] });
    expect(isUpNextOver({ ...item, readyAt: at }, [source, stacked], NOW)).toBe(true);
  });

  it('is not ended by a log from before', () => {
    expect(isUpNextOver(item, [dinner, behavior('dishes', { logs: [log('x', NOW - 5 * MIN)] })], NOW)).toBe(false);
  });

  it('ends with the day', () => {
    const tomorrow = new Date(2026, 11, 26, 2).getTime();
    expect(isUpNextOver(item, all, tomorrow)).toBe(true);
    expect(isUpNextOver(item, all, tomorrow, 4)).toBe(false);
  });
});

describe('getVisibleUpNext', () => {
  it('shows the soonest first', () => {
    expect(getVisibleUpNext([...queue()].reverse(), all, NOW).map(row => row.behavior.id)).toEqual([
      'dishes',
      'vitamins',
    ]);
  });

  it('hides everything once the log that queued it is deleted', () => {
    expect(getVisibleUpNext(queue(), [{ ...dinner, logs: [] }, dishes, vitamins], NOW)).toEqual([]);
  });

  it('hides private behaviours when asked', () => {
    const secret = [dinner, behavior('dishes', { private: true }), vitamins];
    expect(getVisibleUpNext(queue(), secret, NOW, { hidePrivate: true })).toHaveLength(1);
    expect(getVisibleUpNext(queue(), secret, NOW)).toHaveLength(2);
  });
});
