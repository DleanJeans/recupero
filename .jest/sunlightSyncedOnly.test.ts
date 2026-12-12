import { SYNCED_ONLY_SUNLIGHT_STATUS, withoutLiveTracking } from '../src/utils/sunlight-utils';

describe('withoutLiveTracking (web shows synced sunlight only)', () => {
  const live = {
    status: { kind: 'off' as const, label: 'Not tracking · location isn\'t "Allow all the time"' },
    locationAllowed: false,
    luxNow: 9000,
    rawLuxNow: 8000,
    outSince: 1_000,
    tracksHere: true,
    goalMinutes: 30,
    today: { minutes: 63 },
  };

  it('drops the live status, lux and location warning', () => {
    const shown = withoutLiveTracking(live);
    expect(shown.status).toEqual(SYNCED_ONLY_SUNLIGHT_STATUS);
    expect(shown.status.kind).not.toBe('off');
    expect(shown.locationAllowed).toBe(true);
    expect(shown.luxNow).toBeUndefined();
    expect(shown.rawLuxNow).toBeUndefined();
    expect(shown.outSince).toBeUndefined();
    expect(shown.tracksHere).toBe(false);
  });

  it('keeps the synced minutes and goal', () => {
    const shown = withoutLiveTracking(live);
    expect(shown.today.minutes).toBe(63);
    expect(shown.goalMinutes).toBe(30);
  });
});
