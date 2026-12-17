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
});
