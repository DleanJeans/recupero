import type { BehaviorEntry } from '../src/types/behavior';
import { buildTimelineItems, getTodayTimelineEntries } from '../src/utils/home-timeline-utils';

const at = (iso: string) => new Date(iso).getTime();
const behavior = (id: string, logs: BehaviorEntry['logs']) => ({ id, name: id, logs }) as unknown as BehaviorEntry;

describe('getTodayTimelineEntries', () => {
  const wake = behavior('wake', [{ id: 'w', timestamp: at('2026-12-17T07:12:00') }] as never);
  const sleep = behavior('sleep', [
    {
      id: 's',
      timestamp: at('2026-12-16T23:41:00'),
      endTimestamp: at('2026-12-17T07:12:00'),
      sleep: { asleepMinutes: 430 },
    },
    {
      id: 'old',
      timestamp: at('2026-12-15T23:41:00'),
      endTimestamp: at('2026-12-16T07:00:00'),
      sleep: { asleepMinutes: 400 },
    },
  ] as never);

  it('puts last night’s sleep before Wake Up and skips older sleeps', () => {
    const ids = getTodayTimelineEntries([wake, sleep], '2026-12-17', 4, false).map(e => e.log.id);
    expect(ids).toEqual(['s', 'w']);
  });

  it('adds a Wake Up node at the end of a main sleep, not a nap', () => {
    const entries = getTodayTimelineEntries([sleep], '2026-12-17', 4, false);
    expect(buildTimelineItems(entries).map(i => i.key)).toEqual(['s', 's:wake']);
    const nap = behavior('nap', [
      {
        id: 'n',
        timestamp: at('2026-12-17T14:00:00'),
        endTimestamp: at('2026-12-17T14:40:00'),
        sleep: { asleepMinutes: 35 },
      },
    ] as never);
    expect(buildTimelineItems(getTodayTimelineEntries([nap], '2026-12-17', 4, false)).map(i => i.key)).toEqual(['n']);
  });

  const night = (id: string, from: string, to: string, asleepMinutes: number) => ({
    id,
    timestamp: at(from),
    endTimestamp: at(to),
    sleep: { asleepMinutes },
  });
  const keys = (behaviors: BehaviorEntry[], date: string, cutoff: number) =>
    buildTimelineItems(getTodayTimelineEntries(behaviors, date, cutoff, false)).map(i => i.key);

  it('leaves out its own Wake Up node when you logged one', () => {
    const logged = behavior('Wake Up', [{ id: 'w', timestamp: at('2026-12-17T07:20:00') }] as never);
    expect(keys([logged, sleep], '2026-12-17', 4)).toEqual(['s', 'w']);
  });

  it('adds one Wake Up after the last part of a split night', () => {
    const split = behavior('sleep', [
      night('a', '2026-12-16T23:00:00', '2026-12-17T01:30:00', 140),
      night('b', '2026-12-17T02:00:00', '2026-12-17T04:30:00', 140),
    ] as never);
    expect(keys([split], '2026-12-17', 4)).toEqual(['a', 'b', 'b:wake']);
  });

  it('keeps last night on the new day for a waking just before the day cutoff', () => {
    const early = behavior('sleep', [night('e', '2026-12-16T22:00:00', '2026-12-17T05:30:00', 420)] as never);
    expect(keys([early], '2026-12-17', 6)).toEqual(['e', 'e:wake']);
  });
});
