vi.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => undefined), removeItem: vi.fn() },
}));
vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
vi.mock('../modules/app-usage', () => ({ AppUsage: null }));

import { useBehaviorStore } from '../src/store/behavior-store';
import { useGuidedRoutinesStore } from '../src/store/guided-routines-store';
import { quickNapTemplate } from '../src/utils/guided-routine-utils';
import { applyRunResult } from '../src/utils/guided-run';

const MIN = 60_000;

describe('a finished guided run', () => {
  it('logs the nap to one behavior, made the first time', () => {
    const routineId = useGuidedRoutinesStore.getState().addRoutine(quickNapTemplate());
    const run = (at: number) =>
      applyRunResult({
        routineId,
        startedAt: at,
        endedAt: at + 30 * MIN,
        offStartAt: at + MIN,
        longestOffMs: 25 * MIN,
        broughtBack: 0,
        outcome: 'done',
      });
    run(1_000_000);
    run(9_000_000);
    const naps = useBehaviorStore.getState().behaviors.filter(b => b.name === 'Nap');
    expect(naps).toHaveLength(1);
    expect(naps[0].logs.map(log => (log.endTimestamp ?? 0) - log.timestamp)).toEqual([25 * MIN, 25 * MIN]);
    const { routines, lastResult } = useGuidedRoutinesStore.getState();
    expect(routines[0].log?.behaviorId).toBe(naps[0].id);
    expect(lastResult?.logged).toBe(true);
  });
});
