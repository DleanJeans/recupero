import type { AdenosineSleep } from '../src/utils/adenosine-utils';
import {
  buildWakeAnchors,
  canGetWakeBonus,
  DEFAULT_WAKE_BONUS_SETTINGS,
  formatBonusXp,
  getBonusXp,
  getHoursToNextStep,
  getLogWakeMultiplierFor,
  getWakeMultiplierAt,
  getWakeStateAt,
  setWakeIndex,
  type WakeIndex,
} from '../src/utils/wake-bonus-utils';
import { getBehaviorXp, getLogXp } from '../src/utils/xp-utils';

const H = 60 * 60 * 1000;
const T0 = Date.UTC(2026, 11, 16, 16, 0); // 23:00 local-ish, any fixed time works

function sleep(startH: number, hours: number, asleepHours = hours, behaviorId = 'sleep'): AdenosineSleep {
  return { start: T0 + startH * H, end: T0 + (startH + hours) * H, asleepHours, behaviorId, logId: `${startH}` };
}

function index(sleeps: AdenosineSleep[], settings = DEFAULT_WAKE_BONUS_SETTINGS): WakeIndex {
  return { anchors: buildWakeAnchors(sleeps, settings), sleepBehaviorIds: new Set(['sleep']), settings };
}

describe('getWakeMultiplierAt', () => {
  it('holds x2 through the plateau, then fades to x0.5 at 16h and x0.1 at 24h in 0.05 steps', () => {
    const table = [0, 1, 2, 4, 8, 12, 16, 20, 24, 30].map(h => getWakeMultiplierAt(h, 1));
    expect(table).toEqual([2, 2, 1.8, 1.5, 1.05, 0.7, 0.5, 0.2, 0.1, 0.1]);
  });

  it('keeps x2 for two hours with a 2h plateau', () => {
    expect(getWakeMultiplierAt(2, 2)).toBe(2);
    expect(getWakeMultiplierAt(16, 2)).toBe(0.5);
  });

  it('only ever returns multiples of 0.05', () => {
    for (let h = 0; h < 26; h += 0.37) {
      const m = getWakeMultiplierAt(h, 1);
      expect(Math.abs(m * 20 - Math.round(m * 20))).toBeLessThan(1e-9);
    }
  });

  it('finds the next step down', () => {
    const next = getHoursToNextStep(2.17, 1);
    expect(next).toBeGreaterThan(0);
    expect(getWakeMultiplierAt(2.17 + (next ?? 0), 1)).toBeLessThan(getWakeMultiplierAt(2.17, 1));
    expect(getHoursToNextStep(30, 1)).toBeUndefined();
  });
});

describe('awake clock', () => {
  it('starts at 0 after a full night and counts hours since waking', () => {
    const idx = index([sleep(0, 8.2, 8.1)]);
    const state = getWakeStateAt(idx, T0 + (8.2 + 3) * H);
    expect(state?.clock).toBeCloseTo(3);
    expect(state?.multiplier).toBe(getWakeMultiplierAt(3, 1));
  });

  it('starts a short night at the hours missed', () => {
    const idx = index([sleep(0, 6.5, 6)]);
    expect(getWakeStateAt(idx, T0 + 6.5 * H)?.clock).toBeCloseTo(2);
    expect(getWakeStateAt(idx, T0 + 6.5 * H)?.multiplier).toBe(1.8);
  });

  it('a nap pauses the clock and winds it back by half its length, at most 1h', () => {
    const idx = index([sleep(0, 8, 8), sleep(14, 0.5), sleep(20, 3 - 0.1)]);
    // awake 6h at the nap, wound back 15 min
    expect(getWakeStateAt(idx, T0 + 14.5 * H)?.clock).toBeCloseTo(5.75);
    // second nap (2.9h) is capped at 1h back: clock 5.75 + 5.5 = 11.25 -> 10.25
    expect(getWakeStateAt(idx, T0 + 22.9 * H)?.clock).toBeCloseTo(10.25);
  });

  it('ignores naps under 10 minutes', () => {
    const idx = index([sleep(0, 8), sleep(12, 0.1)]);
    expect(idx.anchors).toHaveLength(1);
  });

  it('merges a night split in two and counts an overlapping copy once', () => {
    const split = index([sleep(0, 3.5), sleep(4, 4)]);
    expect(split.anchors).toHaveLength(1);
    expect(split.anchors[0].asleepHours).toBeCloseTo(7.5);
    const copy = index([sleep(0, 8), sleep(0, 8, 8, 'manual')]);
    expect(copy.anchors).toHaveLength(1);
    expect(copy.anchors[0].asleepHours).toBeCloseTo(8);
  });

  it('has no bonus while asleep, before the first sleep, or 48h after the last one', () => {
    const idx = index([sleep(0, 8)]);
    expect(getWakeStateAt(idx, T0 + 2 * H)).toBeUndefined();
    expect(getWakeStateAt(idx, T0 - 5 * H)).toBeUndefined();
    expect(getWakeStateAt(idx, T0 + (8 + 49) * H)).toBeUndefined();
    expect(getWakeStateAt(idx, T0 + (8 + 30) * H)?.multiplier).toBe(0.1);
  });
});

describe('log multiplier', () => {
  const idx = index([sleep(0, 8)]);
  const workout = { id: 'w', type: 'desirable' as const };

  it('uses the log time for an instant log', () => {
    expect(getLogWakeMultiplierFor({ timestamp: T0 + 9 * H }, workout, idx)).toBe(2);
  });

  it('averages over a timed session', () => {
    const m = getLogWakeMultiplierFor({ timestamp: T0 + 8 * H, endTimestamp: T0 + 16 * H }, workout, idx);
    expect(m).toBeLessThan(2);
    expect(m).toBeGreaterThan(getWakeMultiplierAt(8, 1));
  });

  it('skips sleep behaviours, undesirable ones, opted-out ones and a turned-off bonus', () => {
    expect(canGetWakeBonus({ id: 'sleep' }, idx)).toBe(false);
    expect(canGetWakeBonus({ id: 'x', type: 'undesirable' }, idx)).toBe(false);
    expect(canGetWakeBonus({ id: 'x', wakeBonusOff: true }, idx)).toBe(false);
    expect(canGetWakeBonus({ id: 'x' }, { ...idx, settings: { ...idx.settings, enabled: false } })).toBe(false);
    expect(canGetWakeBonus(workout, idx)).toBe(true);
  });

  it('gives old logs with no sleep logged no bonus', () => {
    expect(getLogWakeMultiplierFor({ timestamp: T0 - 100 * H }, workout, idx)).toBeUndefined();
  });
});

describe('XP with the bonus', () => {
  afterEach(() => setWakeIndex(undefined));

  const log = (startH: number, minutes: number) => ({
    id: `l${startH}`,
    timestamp: T0 + startH * H,
    endTimestamp: T0 + startH * H + minutes * 60_000,
  });

  it('multiplies log XP and refreshes cached totals when sleep changes', () => {
    const behavior = { id: 'w', name: 'Workout', type: 'desirable', logs: [log(9, 10)], xpEnabled: true } as never;
    expect(getBehaviorXp(behavior)).toBe(10);
    setWakeIndex(index([sleep(0, 8)]));
    expect(getLogXp((behavior as { logs: never[] }).logs[0], behavior)).toBe(20);
    expect(getBehaviorXp(behavior)).toBe(20);
    setWakeIndex(index([sleep(0, 5, 5)]));
    // 3h short: clock starts at 3 on waking at 5h, so at 9h it reads 7h (x1.15)
    expect(getBehaviorXp(behavior)).toBe(11.5);
  });

  it('formats the bonus chip', () => {
    expect(formatBonusXp(getBonusXp(25, 1.8))).toBe('+20 Bonus XP');
    expect(formatBonusXp(getBonusXp(25, 0.6))).toBe('−10 XP');
  });
});
