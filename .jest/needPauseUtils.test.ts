import type { NeedConfig } from '../src/types/need';
import { replayNeedLevels } from '../src/utils/need-history-utils';
import { computeNeedSnapshots } from '../src/utils/need-level-utils';
import {
  endNeedPause,
  formatNeedPause,
  getActiveNeedPause,
  getActiveWindowStart,
  getNeedPausedRanges,
  getNeedPauseGeofenceRegions,
  getNeedsResumedByRegion,
  getPausedMs,
  isNeedPauseOver,
  NEED_PAUSE_PIN_RADIUS_M,
  startNeedPause,
} from '../src/utils/need-pause-utils';
import {
  DEFAULT_NEED_CONFIGS,
  getNeedLookbackStart,
  getNeedLowForecasts,
  getNeedNudgePlans,
  getRefilledNeedIds,
  NEED_LOOKBACK_MS,
  type NeedEvent,
  simulateNeed,
} from '../src/utils/need-utils';
import { getSpotState } from '../src/utils/tidiness-utils';

const H = 3_600_000;
const T0 = new Date(2026, 11, 23, 9, 0).getTime();
const full = (ts: number): NeedEvent => ({ ts, kind: 'set', level: 100, behaviorId: 'b', logId: `l${ts}` });
const config = (patch: Partial<NeedConfig> = {}): NeedConfig => ({
  ...DEFAULT_NEED_CONFIGS.hunger,
  emptyHours: 10,
  cravingLine: 30,
  nudgeLine: 15,
  ...patch,
});

describe('pausing a need', () => {
  it('keeps the level while paused and carries on from it after resuming', () => {
    const paused = config({ pause: { start: T0 + 2 * H } });
    const at = (c: NeedConfig, now: number) => simulateNeed([full(T0)], 10, now, getNeedPausedRanges(c)).level;
    expect(at(paused, T0 + 2 * H)).toBeCloseTo(80);
    expect(at(paused, T0 + 9 * H)).toBeCloseTo(80);
    const resumed = endNeedPause(paused, T0 + 9 * H);
    expect(resumed.pause).toBeUndefined();
    expect(at(resumed, T0 + 10 * H)).toBeCloseTo(70);
  });

  it('still counts refills logged while paused', () => {
    const events: NeedEvent[] = [full(T0), { ts: T0 + 5 * H, kind: 'add', amount: 15, behaviorId: 'b', logId: 'x' }];
    expect(simulateNeed(events, 10, T0 + 8 * H, [{ start: T0 + 2 * H, end: T0 + 9 * H }]).level).toBeCloseTo(95);
  });

  it('ends by itself at its time, and that end is kept', () => {
    const c = config({ pause: { start: T0, until: T0 + 3 * H } });
    expect(getActiveNeedPause(c, T0 + 2 * H)).toBeDefined();
    expect(getActiveNeedPause(c, T0 + 3 * H)).toBeUndefined();
    expect(endNeedPause(c, T0 + 8 * H).pausedRanges).toEqual([{ start: T0, end: T0 + 3 * H }]);
    // Pausing again later closes the old one at its own end.
    const again = startNeedPause(c, {}, T0 + 8 * H);
    expect(again.pausedRanges).toEqual([{ start: T0, end: T0 + 3 * H }]);
    expect(again.pause).toEqual({ start: T0 + 8 * H });
  });

  it('keeps the level through a pause longer than the lookback', () => {
    const now = T0 + 10 * 24 * H;
    const c = config({ pause: { start: T0 + H } });
    expect(now - T0).toBeGreaterThan(NEED_LOOKBACK_MS);
    expect(getNeedLookbackStart(c, now)).toBeLessThanOrEqual(T0);
    const [snapshot] = computeNeedSnapshots(
      {
        behaviors: [],
        categories: [],
        configs: Object.fromEntries(
          Object.entries(DEFAULT_NEED_CONFIGS).map(([id, base]) => [
            id,
            id === 'hunger' ? { ...c, enabled: true } : { ...base, enabled: false },
          ]),
        ),
        checkIns: [{ id: 'c', needId: 'hunger', ts: T0, level: 60, source: 'tap' }],
        timerBehaviorId: undefined,
        timerStart: undefined,
        timerStop: undefined,
        parkedTimers: [],
        tidySpots: [],
        tidyMarks: [],
      },
      now,
    );
    expect(snapshot.level).toBeCloseTo(50);
    expect(snapshot.pause).toEqual({ start: T0 + H });
  });

  it('measures paused time inside a window', () => {
    const ranges = [
      { start: T0, end: T0 + 2 * H },
      { start: T0 + 5 * H, end: Number.POSITIVE_INFINITY },
    ];
    expect(getPausedMs(ranges, T0 + H, T0 + 7 * H)).toBe(3 * H);
    expect(getActiveWindowStart(ranges, 4 * H, T0 + 7 * H)).toBe(T0 - H);
    expect(getActiveWindowStart([], 4 * H, T0)).toBe(T0 - 4 * H);
  });

  it('draws a flat line in history charts', () => {
    const points = replayNeedLevels([full(T0)], () => 10, T0, T0 + 6 * H, H, [{ start: T0 + H, end: T0 + 5 * H }]);
    expect(points[points.length - 1].level).toBeCloseTo(80);
    expect(points.find(point => point.ts === T0 + 3 * H)?.level).toBeCloseTo(90);
  });

  it('freezes tidiness spots too', () => {
    const spot = { id: 's', roomId: 'r', name: 'Sink', emoji: '', emptyHours: 10, weight: 1, behaviorIds: [] } as never;
    const marks = [{ id: 'm', spotId: 's', ts: T0, level: 100, checkIn: false }];
    expect(getSpotState(spot, marks, [], T0 + 5 * H, [{ start: T0 + H, end: T0 + 4 * H }]).level).toBeCloseTo(80);
  });

  it('sends no nudge or forecast while paused, and plans from a set end time', () => {
    const open = config({ pause: { start: T0 } });
    const need = (c: NeedConfig) => ({ id: 'hunger', config: c, level: 50, refills: [] });
    expect(getNeedNudgePlans([need(open)], T0 + H)).toEqual([]);
    expect(getNeedLowForecasts([need(open)], T0 + H, T0 + 20 * H)).toEqual([]);
    expect(getRefilledNeedIds([{ ...need(open), level: 5 }], T0 + H)).toEqual(['hunger']);
    const timed = config({ pause: { start: T0, until: T0 + 4 * H } });
    // 50% falls to the 15% nudge line 3.5 h after it resumes.
    expect(getNeedNudgePlans([need(timed)], T0 + H)[0].at).toBe(T0 + 7.5 * H);
  });
});

describe('pauses that end by moving', () => {
  const here = { lat: 16.05, lng: 108.2 };
  const north = (metres: number) => ({ lat: here.lat + metres / 111_195, lng: here.lng });
  const home = { ...here, radiusM: 60 };

  it('ends a pin once outside its radius, unless the fix is vague', () => {
    const pause = { start: T0, pin: here };
    expect(isNeedPauseOver(pause, north(NEED_PAUSE_PIN_RADIUS_M - 20), 10, home)).toBe(false);
    expect(isNeedPauseOver(pause, north(NEED_PAUSE_PIN_RADIUS_M + 50), 10, home)).toBe(true);
    expect(isNeedPauseOver(pause, north(NEED_PAUSE_PIN_RADIUS_M + 50), 400, home)).toBe(false);
  });

  it('ends a home pause inside Home only', () => {
    const pause = { start: T0, home: true as const };
    expect(isNeedPauseOver(pause, north(30), 10, home)).toBe(true);
    expect(isNeedPauseOver(pause, north(300), 10, home)).toBe(false);
    expect(isNeedPauseOver(pause, north(30), 10, undefined)).toBe(false);
  });

  it('watches each pin and Home once, and resumes the right needs', () => {
    const configs = {
      hunger: config({ pause: { start: T0, pin: here } }),
      tidiness: config({ pause: { start: T0, home: true } }),
      hygiene: config({ pause: { start: T0, home: true } }),
      fun: config({ pause: { start: T0, until: T0 + H, pin: here } }),
    };
    const now = T0 + 2 * H;
    const regions = getNeedPauseGeofenceRegions(configs, home, now);
    expect(regions.map(region => region.identifier)).toEqual(['need-pause:pin:hunger', 'need-pause:home']);
    expect(getNeedsResumedByRegion(configs, 'need-pause:home', 'enter', now)).toEqual(['tidiness', 'hygiene']);
    expect(getNeedsResumedByRegion(configs, 'need-pause:home', 'exit', now)).toEqual([]);
    expect(getNeedsResumedByRegion(configs, 'need-pause:pin:hunger', 'exit', now)).toEqual(['hunger']);
  });
});

it('says when the pause ends', () => {
  const clock = () => '8:00 AM';
  const day = () => 'Dec 26';
  const format = (pause: Parameters<typeof formatNeedPause>[0]) => formatNeedPause(pause, T0, clock, day);
  expect(format({ start: T0 })).toBe('Paused');
  expect(format({ start: T0, home: true })).toBe("Paused until you're home");
  expect(format({ start: T0, pin: { lat: 0, lng: 0 } })).toBe('Paused until you leave here');
  expect(format({ start: T0, until: T0 + 2 * H })).toBe('Paused until 8:00 AM');
  expect(format({ start: T0, until: T0 + 23 * H })).toBe('Paused until tomorrow, 8:00 AM');
  expect(format({ start: T0, until: T0 + 72 * H })).toBe('Paused until Dec 26, 8:00 AM');
});
