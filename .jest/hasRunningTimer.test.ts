import { hasRunningTimer } from '../src/store/timer-store';

const idle = { startTimestamp: undefined, stopTimestamp: undefined, pausedAt: undefined, parked: [] as any[] };

describe('hasRunningTimer', () => {
  it('is false when idle, stopped or paused', () => {
    expect(hasRunningTimer(idle)).toBe(false);
    expect(hasRunningTimer({ ...idle, startTimestamp: 1, stopTimestamp: 2 })).toBe(false);
    expect(hasRunningTimer({ ...idle, startTimestamp: 1, pausedAt: 2 })).toBe(false);
  });
  it('is true for the open or a parked running timer', () => {
    expect(hasRunningTimer({ ...idle, startTimestamp: 1 })).toBe(true);
    expect(
      hasRunningTimer({ ...idle, parked: [{ startTimestamp: 1, stopTimestamp: undefined, pausedAt: undefined }] }),
    ).toBe(true);
  });
});
