jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn() },
}));

import { useSunlightStore } from '../src/store/sunlight-store';
import { getRunningManualSession } from '../src/utils/sunlight-utils';

describe('editing the start of an ongoing session', () => {
  it('keeps a detected session running with the new start', () => {
    const now = Date.now();
    const original = { start: now - 55 * 60_000, end: now, ongoing: true };
    useSunlightStore.setState({ manualSessions: [], deletedRanges: [], deletedManualStarts: [] });
    useSunlightStore.getState().editSession(original, { start: now - 90 * 60_000 });
    const { manualSessions, deletedRanges } = useSunlightStore.getState();
    expect(manualSessions).toEqual([{ start: now - 90 * 60_000, end: undefined, lux: undefined, edited: true }]);
    expect(deletedRanges).toEqual([{ start: original.start, end: original.end }]);
    expect(getRunningManualSession(manualSessions, now)?.start).toBe(now - 90 * 60_000);
  });

  it('keeps a running manual session running', () => {
    const now = Date.now();
    const start = now - 30 * 60_000;
    useSunlightStore.setState({ manualSessions: [{ start, lux: 5000 }], deletedRanges: [], deletedManualStarts: [] });
    useSunlightStore
      .getState()
      .editSession({ start, end: now, manual: true, ongoing: true } as never, { start: start - 600_000, lux: 5000 });
    const { manualSessions } = useSunlightStore.getState();
    expect(manualSessions).toHaveLength(1);
    expect(manualSessions[0].end).toBeUndefined();
    expect(manualSessions[0].start).toBe(start - 600_000);
  });
});
