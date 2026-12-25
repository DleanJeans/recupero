import {
  buildAwayPreviewReport,
  buildAwayReport,
  canCompareAwaySnapshot,
  countRowsBelow,
  filterLogsUpTo,
  formatAwayAnimationSeconds,
  formatAwayShortDuration,
  formatAwaySince,
  getAwayNewCravingCount,
  getAwayRankDropCount,
  getAwayRowEnd,
  getAwayTotalXpLost,
  getBehaviorRowFrame,
  getCooledDownItems,
  getCooledRowFrame,
  getNeedRowFrame,
  getVisibleRowKeys,
  isAwayReportEmpty,
  roundAwayAnimationSeconds,
  scheduleRowStarts,
} from '../src/utils/away-report-utils';
import { cumulativeXpForLevel, getLevel, XP_DECAY_RULE } from '../src/utils/xp-utils';

const snapshot = {
  at: 1000,
  xp: { run: 1210, read: 1000, gained: 50, same: 300 },
  needs: { hunger: 64, social: 52, comfort: 60 },
  decayRule: XP_DECAY_RULE,
};

describe('buildAwayReport', () => {
  const report = buildAwayReport(
    snapshot,
    { run: 1160, read: 965, gained: 70, same: 300, fresh: 10 },
    [
      { id: 'hunger', level: 18, cravingLine: 30 },
      { id: 'social', level: 46, cravingLine: 30 },
      { id: 'comfort', level: 57, cravingLine: 30 },
    ],
    5000,
  );

  it('keeps needs that dropped 5 points or more, biggest drop first', () => {
    expect(report.needs.map(n => n.needId)).toEqual(['hunger', 'social']);
  });

  it('keeps behaviors that lost XP, rank drops first', () => {
    expect(getLevel(1210)).toBeGreaterThan(getLevel(1160));
    expect(report.behaviors.map(b => b.behaviorId)).toEqual(['run', 'read']);
  });

  it('counts the header chips', () => {
    expect(getAwayTotalXpLost(report)).toBe(85);
    expect(getAwayRankDropCount(report)).toBe(1);
    expect(getAwayNewCravingCount(report)).toBe(1);
  });
});

describe('buildAwayReport after a decay rule change (REC-70)', () => {
  it('skips XP saved under the old rules but still reports needs', () => {
    const report = buildAwayReport(
      { ...snapshot, decayRule: undefined },
      { run: 1160, read: 965 },
      [{ id: 'hunger', level: 18, cravingLine: 30 }],
      5000,
    );
    expect(report.behaviors).toEqual([]);
    expect(report.needs.map(n => n.needId)).toEqual(['hunger']);
  });
});

describe('behavior row frames', () => {
  const drop = { behaviorId: 'run', from: 1210, to: 1160 };
  const boundary = cumulativeXpForLevel(getLevel(1210));

  it('is hidden before it starts and settled at the end', () => {
    expect(getBehaviorRowFrame(drop, -1, 0.5, 0.8).opacity).toBe(0);
    const end = getBehaviorRowFrame(drop, getAwayRowEnd(1, 0.5, 0.8), 0.5, 0.8);
    expect(end.xp).toBe(1160);
    expect(end.level).toBe(getLevel(1160));
    expect(end.dropped).toBe(true);
    expect(end.done).toBe(true);
    // Option D: the faded part stays, up to the top of the new rank.
    expect(end.ghostEnd).toBe(1);
  });

  it('empties the bar at the rank line, then pops the lower pill with a full bar', () => {
    const atLine = getBehaviorRowFrame(drop, 0.35 + 0.8 * 0.55 - 0.001, 0.5, 0.8);
    expect(atLine.level).toBe(getLevel(1210));
    const popping = getBehaviorRowFrame(drop, 0.35 + 0.8 * 0.55 + 0.1, 0.5, 0.8);
    expect(popping.xp).toBe(boundary);
    expect(popping.level).toBe(getLevel(1210) - 1);
    expect(popping.progress).toBe(1);
    expect(popping.pillScale).toBeLessThan(1);
  });

  it('jumps straight to the end when both animations are off', () => {
    const frame = getBehaviorRowFrame(drop, 0, 0, 0);
    expect(frame.opacity).toBe(1);
    expect(frame.scale).toBe(1);
    expect(frame.xp).toBe(1160);
    expect(frame.pillScale).toBe(1);
  });

  it('keeps the faded part from the old XP when the rank holds', () => {
    const frame = getBehaviorRowFrame({ behaviorId: 'read', from: 1000, to: 965 }, 5, 0.5, 0.8);
    expect(frame.ghostEnd).toBeGreaterThan(frame.progress);
    expect(frame.ghostEnd).toBeLessThan(1);
  });
});

describe('need row frames', () => {
  const fun = { needId: 'fun', from: 45, to: 26, cravingLine: 30 };

  it('drains to the new level and pops the % after crossing the craving line', () => {
    expect(getNeedRowFrame(fun, 5, 0.5, 0.8).level).toBe(26);
    const scales = [0.8, 0.9, 1.0, 1.1].map(t => getNeedRowFrame(fun, t, 0.5, 0.8).percentScale);
    expect(Math.min(...scales)).toBeLessThan(1);
  });

  it('is instant at 0 s', () => {
    const frame = getNeedRowFrame(fun, 0, 0, 0);
    expect(frame.level).toBe(26);
    expect(frame.percentScale).toBe(1);
    expect(frame.done).toBe(true);
  });
});

describe('row scheduling', () => {
  const rows = [
    { key: 'a', y: 0, height: 40 },
    { key: 'b', y: 44, height: 40 },
    { key: 'c', y: 600, height: 62 },
  ];

  it('finds rows in view', () => {
    expect(getVisibleRowKeys(rows, 0, 500)).toEqual(['a', 'b']);
    expect(getVisibleRowKeys(rows, 300, 500)).toEqual(['c']);
  });

  it('counts rows below the view', () => {
    expect(countRowsBelow(rows, 0, 500)).toBe(1);
    expect(countRowsBelow(rows, 300, 500)).toBe(0);
  });

  it('starts new rows one after another and skips started ones', () => {
    const first = scheduleRowStarts({}, ['a', 'b'], 0.2, 0.5);
    expect(first.starts).toEqual({ a: 0.2, b: 0.7 });
    const second = scheduleRowStarts(first.starts, ['b', 'c'], 3, 0.1);
    expect(second.starts.c).toBe(3);
    expect(second.starts.b).toBe(0.7);
  });
});

describe('formatting', () => {
  it('says when the last open was', () => {
    const since = new Date(2026, 11, 6, 23, 40).getTime();
    const now = new Date(2026, 11, 7, 4, 47).getTime();
    expect(formatAwaySince(since, now, '11:40 PM')).toBe('Since Sun 11:40 PM · 5 h ago');
    expect(formatAwaySince(now - 20 * 60_000, now, '4:27 AM')).toBe('Since 4:27 AM · 20 min ago');
  });

  it('formats and rounds the slider seconds', () => {
    expect(formatAwayAnimationSeconds(0)).toBe('Off');
    expect(formatAwayAnimationSeconds(0.5)).toBe('0.5 s');
    expect(roundAwayAnimationSeconds(0.30000000000000004)).toBe(0.3);
  });
});

describe('buildAwayPreviewReport', () => {
  it('makes a few rank drops from real XP', () => {
    const report = buildAwayPreviewReport(
      { a: 500, b: 300, c: 100, d: 50 },
      [{ id: 'hunger', level: 40, cravingLine: 30 }],
      10_000_000,
    );
    expect(getAwayRankDropCount(report)).toBeGreaterThanOrEqual(3);
    expect(report.behaviors).toHaveLength(4);
    expect(report.needs).toHaveLength(1);
  });
});

describe('time tabs', () => {
  it('labels the last-open tab compactly', () => {
    expect(formatAwayShortDuration(13 * 60_000)).toBe('13m');
    expect(formatAwayShortDuration(5 * 3_600_000)).toBe('5h');
    expect(formatAwayShortDuration(3 * 86_400_000)).toBe('3d');
  });

  it('drops logs after the window start', () => {
    const behaviors = [
      { id: 'a', logs: [{ timestamp: 10 }, { timestamp: 30 }] },
      { id: 'b', logs: [{ timestamp: 5 }] },
    ];
    const past = filterLogsUpTo(behaviors, 20);
    expect(past[0].logs).toEqual([{ timestamp: 10 }]);
    expect(past[1]).toBe(behaviors[1]);
  });
});

describe('canCompareAwaySnapshot', () => {
  const base = { at: 0, xp: { a: 10 }, needs: {} as Record<string, number> };

  it('compares snapshots made under the same wake-up bonus rules', () => {
    expect(canCompareAwaySnapshot({ ...base, wakeKey: 'on:1:8' } as never, 'on:1:8')).toBe(true);
  });

  it('skips snapshots from other rules or from before the bonus', () => {
    expect(canCompareAwaySnapshot({ ...base, wakeKey: 'off' } as never, 'on:1:8')).toBe(false);
    expect(canCompareAwaySnapshot(base as never, 'on:1:8')).toBe(false);
  });
});

describe('cooled down', () => {
  const HOUR = 60 * 60 * 1000;
  const rest = {
    id: 'stretch',
    name: 'Stretch',
    type: 'neutral' as const,
    lastTimestamp: 0,
    metadata: {},
    logs: [],
    cooldownMinutes: 24 * 60,
    cooldownEnabled: true,
  };

  it('lists cooldowns that ended while away, newest first', () => {
    const items = getCooledDownItems(
      [
        rest,
        { ...rest, id: 'limit', cooldownType: 'limit', lastTimestamp: HOUR },
        { ...rest, id: 'before', lastTimestamp: -20 * HOUR },
        { ...rest, id: 'later', lastTimestamp: 10 * HOUR },
        { ...rest, id: 'archived', archivedAt: 1 },
        { ...rest, id: 'off', cooldownEnabled: false },
        { ...rest, id: 'private', private: true },
      ],
      20 * HOUR,
      30 * HOUR,
      true,
    );
    expect(items.map(item => [item.behaviorId, item.limit])).toEqual([
      ['limit', true],
      ['stretch', false],
    ]);
  });

  it('is enough for the screen to open, and old saved reports still read as empty', () => {
    const empty = { since: 0, until: 1, needs: [], behaviors: [] };
    expect(isAwayReportEmpty(empty)).toBe(true);
    expect(
      isAwayReportEmpty({ ...empty, cooled: [{ behaviorId: 'a', endedAt: 1, cooldownMinutes: 1, limit: false }] }),
    ).toBe(false);
  });

  it('charges the bar to full', () => {
    expect(getCooledRowFrame(-1, 0.5, 0.8)).toMatchObject({ opacity: 0, progress: 0 });
    expect(getCooledRowFrame(5, 0.5, 0.8)).toEqual({ opacity: 1, scale: 1, progress: 1 });
  });
});
