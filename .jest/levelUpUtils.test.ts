import type { BehaviorEntry, LogEntry } from '../src/types/behavior';
import {
  canNotifyRankUp,
  detectLevelUps,
  getLevelUpDuration,
  getLevelUpFrame,
  getLevelUpPreviewRange,
  getRankPopScale,
  getRankUpButtonText,
  LEVEL_UP_START_DELAY,
  mergeLevelUpEvents,
} from '../src/utils/level-up-utils';
import { cumulativeXpForLevel, getLevel, getLevelProgress, getXpToNextLevel } from '../src/utils/xp-utils';

const NOW = 1_700_000_000_000;

/** A timed log worth `minutes` XP. */
function log(id: string, minutes: number): LogEntry {
  const timestamp = NOW - 60 * 60_000;
  return { id, timestamp, endTimestamp: timestamp + minutes * 60_000 } as LogEntry;
}

function behavior(overrides: Partial<BehaviorEntry> = {}): BehaviorEntry {
  return {
    id: 'b1',
    name: 'YouTube',
    type: 'neutral',
    categoryId: 'fun',
    lastTimestamp: null,
    metadata: {},
    logs: [],
    cooldownMinutes: 0,
    xpEnabled: true,
    ...overrides,
  } as BehaviorEntry;
}

const options = { now: NOW, dayCutoffHour: 0 };

describe('detectLevelUps', () => {
  it('only records behaviors it has not seen yet', () => {
    const result = detectLevelUps([behavior({ logs: [log('a', 100)] })], {}, options);
    expect(result.events).toEqual([]);
    expect(result.seen.b1.level).toBe(getLevel(100));
  });

  it('queues a level-up starting from the XP before the new log', () => {
    const before = behavior({ logs: [log('a', 20)] });
    const after = behavior({ logs: [log('a', 20), log('b', 30)] });
    const seen = { b1: { level: getLevel(20), xp: 20 } };
    const result = detectLevelUps([after], seen, { ...options, previous: [before] });
    expect(result.events).toEqual([{ behaviorId: 'b1', fromXp: 20, toXp: 50, at: NOW }]);
    expect(result.seen.b1.level).toBe(getLevel(50));
  });

  it('uses the saved XP for logs added while the app was closed', () => {
    const after = behavior({ logs: [log('a', 20), log('b', 30)] });
    const result = detectLevelUps([after], { b1: { level: 0, xp: 20 } }, { ...options, rebase: true });
    expect(result.events[0]).toMatchObject({ fromXp: 20, toXp: 50, whileAway: true });
  });

  it('queues a level-up for habits to break, without a notification', () => {
    const habit = behavior({ type: 'undesirable', logs: [log('a', 60)] });
    expect(detectLevelUps([habit], { b1: { level: 0, xp: 0 } }, options).events).toHaveLength(1);
    expect(canNotifyRankUp(habit)).toBe(false);
    expect(canNotifyRankUp(behavior())).toBe(true);
  });

  it('skips archived and XP-off behaviors', () => {
    const seen = { b1: { level: 0, xp: 0 } };
    const extras: Partial<BehaviorEntry>[] = [{ archivedAt: 1 }, { xpEnabled: undefined }];
    for (const extra of extras) {
      expect(detectLevelUps([behavior({ ...extra, logs: [log('a', 60)] })], seen, options).events).toEqual([]);
    }
  });

  it('keeps the best level within a session but lowers it on app open', () => {
    const now = behavior({ logs: [log('a', 10)] });
    const seen = { b1: { level: 2, xp: 90 } };
    expect(detectLevelUps([now], seen, options).seen.b1.level).toBe(2);
    expect(detectLevelUps([now], seen, { ...options, rebase: true }).seen.b1.level).toBe(0);
  });
});

describe('mergeLevelUpEvents', () => {
  const first = { behaviorId: 'b1', fromXp: 20, toXp: 50, at: 1 };
  const again = { behaviorId: 'b1', fromXp: 50, toXp: 100, at: 2 };

  it('grows a waiting level-up of the same behavior', () => {
    expect(mergeLevelUpEvents([first], [again], false)).toEqual([{ ...first, toXp: 100, at: 2 }]);
  });

  it('adds a new one when the same behavior is already on screen', () => {
    expect(mergeLevelUpEvents([first], [again], true)).toEqual([first, again]);
  });
});

describe('level-up frames', () => {
  const fromXp = 20;
  const toXp = cumulativeXpForLevel(2) + 10;

  it('starts at the old XP and ends at the new XP and level', () => {
    expect(getLevelUpFrame(fromXp, toXp, 0)).toMatchObject({ xp: fromXp, level: 0, levelsGained: 0 });
    const end = getLevelUpFrame(fromXp, toXp, getLevelUpDuration(fromXp, toXp) + 1);
    expect(end).toMatchObject({ xp: toXp, level: 2, levelsGained: 2, pillScale: 1 });
  });

  it('bumps the pill for later ranks as the bar passes them', () => {
    let sawPop = false;
    for (let t = LEVEL_UP_START_DELAY; t < getLevelUpDuration(fromXp, toXp); t += 0.05) {
      const frame = getLevelUpFrame(fromXp, toXp, t);
      expect(frame.progress).toBeGreaterThanOrEqual(0);
      expect(frame.progress).toBeLessThanOrEqual(1);
      if (frame.pillScale > 1.2) sawPop = true;
    }
    expect(sawPop).toBe(true);
  });

  it('wraps from 100% to 0% without pausing (one ease over the whole fill)', () => {
    const wrapFrom = cumulativeXpForLevel(2) - 5;
    const wrapTo = cumulativeXpForLevel(2) + 5;
    const wrapEnd = getLevelUpDuration(wrapFrom, wrapTo);
    let previous = getLevelUpFrame(wrapFrom, wrapTo, LEVEL_UP_START_DELAY);
    let stalled = 0;
    for (let t = LEVEL_UP_START_DELAY + 0.02; t <= wrapEnd; t += 0.02) {
      const frame = getLevelUpFrame(wrapFrom, wrapTo, t);
      if (frame.xp === previous.xp && frame.xp < wrapTo) stalled++;
      previous = frame;
    }
    expect(stalled).toBe(0);
  });
});

describe('getLevelUpPreviewRange', () => {
  it('always crosses a level', () => {
    for (const xp of [0, 10, 200, 5000]) {
      const { fromXp, toXp } = getLevelUpPreviewRange(xp);
      expect(getLevel(toXp)).toBeGreaterThan(getLevel(fromXp));
    }
  });
});

describe('top rank (SSS+)', () => {
  it('keeps the bar full and never levels up past Lv9', () => {
    const xp = cumulativeXpForLevel(9) + 3;
    expect(getLevelProgress(xp)).toBe(1);
    expect(getXpToNextLevel(xp)).toBe(0);
    expect(getLevelProgress(cumulativeXpForLevel(12) + 1)).toBe(1);
  });
});

describe('level up frame at the end of the animation', () => {
  it('lands exactly on the final XP so throttled text updates still end correct', async () => {
    const { getLevelUpDuration, getLevelUpFrame } = await import('../src/utils/level-up-utils');
    const duration = getLevelUpDuration(10, 400);
    const frame = getLevelUpFrame(10, 400, duration);
    expect(frame.xp).toBe(400);
    expect(frame.pillScale).toBe(1);
  });
});

describe('level up preview range for a single behavior', () => {
  it('always ends above the start, even for a behavior with no XP', async () => {
    const { getLevelUpPreviewRange } = await import('../src/utils/level-up-utils');
    for (const xp of [0, 50, 5000]) {
      const { fromXp, toXp } = getLevelUpPreviewRange(xp);
      expect(toXp).toBeGreaterThan(fromXp);
    }
  });
});

describe('getRankPopScale', () => {
  const fromXp = cumulativeXpForLevel(2) + 5;
  const toXp = cumulativeXpForLevel(3) + 5;
  const end =
    LEVEL_UP_START_DELAY +
    0.9 * Math.min(1, (cumulativeXpForLevel(3) - fromXp) / (cumulativeXpForLevel(3) - cumulativeXpForLevel(2)));

  it('starts at size 0, peaks at 150% and lands on 1 when the first fill ends', () => {
    expect(getRankPopScale(fromXp, toXp, 0)).toBe(0);
    expect(getRankPopScale(fromXp, toXp, end)).toBe(1);
    let peak = 0;
    for (let t = LEVEL_UP_START_DELAY; t <= end; t += 0.01) peak = Math.max(peak, getRankPopScale(fromXp, toXp, t));
    expect(peak).toBeCloseTo(1.5, 1);
  });

  it('stays at 1 when no rank is crossed', () => {
    expect(getRankPopScale(fromXp, fromXp + 1, 0.2)).toBe(1);
  });
});

describe('getRankUpButtonText', () => {
  it('reacts to the kind of behavior', () => {
    expect(getRankUpButtonText('desirable', 0)).toBe('Nice!');
    expect(getRankUpButtonText('neutral', 0)).toBe('Okay');
    expect(getRankUpButtonText('undesirable', 0)).toBe('Oh no!');
  });

  it('counts the rank ups still waiting', () => {
    expect(getRankUpButtonText('neutral', 2)).toBe('Next (2)');
  });
});
