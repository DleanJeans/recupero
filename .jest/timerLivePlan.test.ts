import type { BehaviorEntry } from '../src/types/behavior';
import {
  buildTimerLivePlan,
  getLiveTimer,
  getRankUpBody,
  getRankUpTitle,
  getTimerRankUps,
  parseNotificationLink,
} from '../src/utils/timer-live-plan-utils';
import { getRunningTimerIds } from '../src/utils/timer-utils';

const MIN = 60_000;
const start = new Date(2026, 11, 25, 14, 2).getTime();
/** 168 XP: rank C (from 130), 38/100 towards B. */
const german: BehaviorEntry = {
  id: 'german',
  name: 'German',
  type: 'desirable',
  icon: '🇩🇪',
  lastTimestamp: start - 1000 * MIN,
  metadata: {},
  logs: [{ id: 'l', timestamp: start - 1168 * MIN, endTimestamp: start - 1000 * MIN }],
  cooldownMinutes: 0,
  xpEnabled: true,
};
const options = { now: start + 24 * MIN, dayCutoffHour: 0, linkBase: 'exp+recupero://notif/' };

describe('live timer plan', () => {
  it('works out XP ahead and when the next ranks are reached', () => {
    const plan = buildTimerLivePlan(german, start, options);
    expect(plan).toMatchObject({ name: 'German', icon: '🇩🇪', showBar: true, notifyRankUp: true });
    expect(plan.points?.[0]).toEqual([start, 168]);
    expect(plan.points?.[1]).toEqual([start + 10 * MIN, 178]);
    const [first, second] = getTimerRankUps(plan, options.now);
    expect(first).toEqual({ at: start + 62 * MIN, level: 4, fromXp: 168, toXp: 230 });
    expect(second.level).toBe(5);
    expect(getTimerRankUps(plan, start + 63 * MIN)[0].level).toBe(5);
  });

  it('follows the behavior settings', () => {
    expect(buildTimerLivePlan({ ...german, timerLevelBarOff: true }, start, options).showBar).toBe(false);
    const quiet = buildTimerLivePlan({ ...german, rankUpNotifyOff: true }, start, options);
    expect(getTimerRankUps(quiet, start)).toEqual([]);
    expect(buildTimerLivePlan({ ...german, type: 'undesirable' }, start, options).notifyRankUp).toBe(false);
    expect(buildTimerLivePlan({ ...german, xpEnabled: undefined }, start, options)).toMatchObject({
      showBar: false,
      notifyRankUp: false,
    });
  });

  it('keeps the bar still for flat XP, which is earned on saving', () => {
    const plan = buildTimerLivePlan({ ...german, flatLogXp: 5 }, start, options);
    expect(plan.points).toHaveLength(1);
    expect(getTimerRankUps(plan, start)).toEqual([]);
  });

  it('picks the timer on screen, else the last parked one still running', () => {
    const parked = [
      { lockedBehaviorId: 'a', startTimestamp: 1, stopTimestamp: undefined },
      { lockedBehaviorId: 'b', startTimestamp: 2, stopTimestamp: undefined },
      { lockedBehaviorId: 'c', startTimestamp: 3, stopTimestamp: 4 },
    ];
    expect(getLiveTimer({ lockedBehaviorId: 'x', startTimestamp: 9, parked })).toEqual({
      behaviorId: 'x',
      startedAt: 9,
    });
    expect(getLiveTimer({ lockedBehaviorId: 'x', startTimestamp: 9, stopTimestamp: 10, parked })?.behaviorId).toBe('b');
    expect(getLiveTimer({ parked: [] })).toBeUndefined();
    expect([...getRunningTimerIds({ parked })]).toEqual(['a', 'b']);
  });

  it('writes the alert', () => {
    expect(getRankUpTitle('German', 4)).toBe('Rank up! German is now B');
    expect(getRankUpBody(168, 230, true)).toBe('+62 XP this session');
    expect(getRankUpBody(0, 1234.4, false)).toBe('+1,234 XP');
  });

  it('reads its own links only', () => {
    expect(parseNotificationLink('exp+recupero-preview://notif/timer')).toEqual({ kind: 'timer' });
    expect(parseNotificationLink('exp+recupero://notif/rank-up?behaviorId=a%20b&from=168.0&to=230.0')).toEqual({
      kind: 'rank-up',
      behaviorId: 'a b',
      fromXp: 168,
      toXp: 230,
    });
    expect(parseNotificationLink('exp+recupero://notif/rank-up?behaviorId=a')).toBeNull();
    expect(parseNotificationLink('exp+recupero://timer')).toBeNull();
    expect(parseNotificationLink(null)).toBeNull();
  });
});
