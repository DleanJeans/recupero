import type { CravingLog } from '../src/types/craving';
import type { UrgeCheckIn } from '../src/types/urge';
import {
  createCopingUrge,
  formatBuildTime,
  formatFullIn,
  formatUrgeDetail,
  getCopingUrgeItems,
  getLearnedFullInHours,
  getUrgeChartData,
  getUrgeHistory,
  getUrgeState,
  getUrgeTone,
  learnUrgeFullInHours,
  sortUrges,
  toUrgeLevel,
} from '../src/utils/urge-utils';

const H = 3_600_000;
const T0 = new Date(2026, 10, 24, 8, 0).getTime();
const craving = (over: Partial<CravingLog>): CravingLog => ({
  id: 'c',
  behaviorId: 'b',
  startedAt: T0,
  rideMs: 600_000,
  ratings: [],
  ...over,
});

/** Logs without an end at these times. */
const logsAt = (times: number[]) => times.map(timestamp => ({ timestamp }));

describe('learned full-in time', () => {
  it('needs two sessions', () => {
    expect(getLearnedFullInHours([])).toBeUndefined();
    expect(getLearnedFullInHours(logsAt([T0]))).toBeUndefined();
  });
  it('uses the median gap and merges logs within 30 min', () => {
    const logs = [T0, T0 + 10 * 60_000, T0 + 20 * H, T0 + 40 * H, T0 + 100 * H];
    // sessions at 0, 20, 40, 100 h -> gaps 20, 20, 60 -> median 20
    expect(getLearnedFullInHours(logsAt(logs))).toBe(20);
  });
  it('clamps to 1h..60d', () => {
    expect(getLearnedFullInHours(logsAt([T0, T0 + 40 * 60_000]))).toBe(1);
    expect(getLearnedFullInHours(logsAt([T0, T0 + 200 * 24 * H]))).toBe(24 * 60);
  });
});

describe('urge level', () => {
  const urge = { ...createCopingUrge('b', T0 - 100 * H), fullInHours: 20 };

  it('rises from the last log and caps at 100', () => {
    expect(getUrgeState(urge, logsAt([T0]), [], [], T0 + 10 * H).level).toBeCloseTo(50);
    expect(getUrgeState(urge, logsAt([T0]), [], [], T0 + 30 * H).level).toBe(100);
  });
  it('starts from addedAt when never logged', () => {
    const fresh = { ...urge, addedAt: T0 };
    expect(getUrgeState(fresh, [], [], [], T0 + 5 * H).level).toBeCloseTo(25);
  });
  it('a rating sets the level, riding it out drops it, giving in resets it', () => {
    const rated = craving({ ratings: [{ ts: T0 + 2 * H, level: 4 }], outcome: 'resisted', endedAt: T0 + 2 * H });
    // 2h: rated 4 -> 80 (the ride's first rating also speeds the rate up 15%: 5 -> 5.75/h),
    // then resisted -> 40, then +5.75/h for 2h -> ~51.5
    const state = getUrgeState(urge, logsAt([T0]), [rated], [], T0 + 4 * H);
    expect(state.fullInHours).toBeCloseTo(17.4);
    expect(state.level).toBeCloseTo(40 + 2 * (100 / 17.4));
    const gaveIn = craving({ outcome: 'gaveIn', endedAt: T0 + 8 * H });
    expect(getUrgeState(urge, logsAt([T0]), [gaveIn], [], T0 + 10 * H).level).toBeCloseTo(10);
  });
  it('ignores cravings from before the last log and for other behaviours', () => {
    const old = craving({ outcome: 'gaveIn', endedAt: T0 - H });
    const other = craving({ behaviorId: 'x', outcome: 'gaveIn', endedAt: T0 + 5 * H });
    expect(getUrgeState(urge, logsAt([T0]), [old, other], [], T0 + 10 * H).level).toBeCloseTo(50);
  });
  it('predicts when it crosses the line', () => {
    const state = getUrgeState(urge, logsAt([T0]), [], [], T0 + 10 * H);
    expect(state.crossesLineAt).toBe(T0 + 14 * H);
    expect(getUrgeState(urge, logsAt([T0]), [], [], T0 + 15 * H).crossesLineAt).toBeUndefined();
  });
  it('falls back to 24h without a set or learned rate', () => {
    const auto = { ...urge, fullInHours: undefined };
    const state = getUrgeState(auto, logsAt([T0]), [], [], T0 + 12 * H);
    expect(state.startSource).toBe('default');
    expect(state.level).toBeCloseTo(50);
  });
});

describe('helpers', () => {
  it('maps level to 1-5', () => {
    expect(toUrgeLevel(0)).toBe(1);
    expect(toUrgeLevel(41)).toBe(3);
    expect(toUrgeLevel(100)).toBe(5);
  });
  it('tones', () => {
    expect(getUrgeTone(70, 70)).toBe('past');
    expect(getUrgeTone(50, 70)).toBe('near');
    expect(getUrgeTone(10, 70)).toBe('calm');
  });
  it('formats full-in', () => {
    expect(formatFullIn(20)).toBe('20h');
    expect(formatFullIn(72)).toBe('3d');
    expect(formatFullIn(24 * 21)).toBe('3w');
  });
  it('sorts by level relative to line', () => {
    const mk = (level: number, line: number) => ({
      urge: { ...createCopingUrge('b', 0), line },
      state: { level } as ReturnType<typeof getUrgeState>,
    });
    expect(sortUrges([mk(50, 100), mk(60, 70)]).map(i => i.state.level)).toEqual([60, 50]);
  });
});

describe('learning the build-up from check-ins', () => {
  const at = (h: number, level: number) => ({ ts: T0 + h * H, level });
  it('moves 25% toward the implied rate, at most 15% a step', () => {
    // 20h -> 5/h. 2h after 0%, check-in at 20% implies 10/h: target 6.25/h, capped at 5.75/h.
    expect(learnUrgeFullInHours(20, at(0, 0), at(2, 20))).toBe(17.4);
    // A check-in at 10% after 2h implies 5/h: no change.
    expect(learnUrgeFullInHours(20, at(0, 0), at(2, 10))).toBe(20);
    // Slower than expected: 6% after 2h implies 3/h: target 4.5/h -> 22.2h.
    expect(learnUrgeFullInHours(20, at(0, 0), at(2, 6))).toBe(22.2);
  });
  it('ignores check-ins too soon after the last point, or without one', () => {
    expect(learnUrgeFullInHours(20, at(0, 0), at(0.25, 80))).toBe(20);
    expect(learnUrgeFullInHours(20, undefined, at(2, 80))).toBe(20);
  });
  it('a check-in at 100% can only speed it up', () => {
    // Already expected full: says nothing.
    expect(learnUrgeFullInHours(20, at(0, 0), at(30, 100))).toBe(20);
    // Full sooner than expected: faster.
    expect(learnUrgeFullInHours(20, at(0, 0), at(10, 100))).toBeLessThan(20);
  });

  const urge = { ...createCopingUrge('b', T0 - 100 * H), fullInHours: 20 };
  const checkIn = (h: number, level: number, id = `${h}`): UrgeCheckIn => ({
    id,
    behaviorId: 'b',
    ts: T0 + h * H,
    level,
  });

  it('a check-in sets the level and teaches the rate', () => {
    const state = getUrgeState(urge, logsAt([T0]), [], [checkIn(2, 20)], T0 + 4 * H);
    expect(state.fullInHours).toBe(17.4);
    expect(state.learnedFrom).toBe(1);
    expect(state.rateHistory.map(p => p.fullInHours)).toEqual([20, 17.4]);
    expect(state.level).toBeCloseTo(20 + 2 * (100 / 17.4));
  });
  it('replays past check-ins so the rate is learned already', () => {
    const logs = [T0, T0 + 24 * H, T0 + 48 * H];
    const checkIns = [checkIn(10, 90, 'a'), checkIn(34, 90, 'b'), checkIn(58, 90, 'c')];
    const state = getUrgeState({ ...urge, fullInHours: undefined }, logsAt(logs), [], checkIns, T0 + 60 * H);
    expect(state.startSource).toBe('gaps');
    expect(state.startHours).toBe(24);
    expect(state.learnedFrom).toBe(3);
    expect(state.fullInHours).toBeLessThan(24);
  });
  it('does not learn from check-ins before the rate was set by hand', () => {
    const set = { ...urge, fullInSetAt: T0 + 3 * H };
    const state = getUrgeState(set, logsAt([T0]), [], [checkIn(2, 20)], T0 + 4 * H);
    expect(state.fullInHours).toBe(20);
    expect(state.level).toBeCloseTo(30);
  });
  it('learns from all saved history, even before the urge was added', () => {
    const now = T0 + 90 * 24 * H;
    const ride = craving({ ratings: [{ ts: T0 + 2 * H, level: 4 }], outcome: 'resisted', endedAt: T0 + 2 * H });
    const state = getUrgeState({ ...urge, addedAt: now - H }, logsAt([T0]), [ride], [], now);
    expect(state.learnedFrom).toBe(1);
    expect(state.rateHistory[0].ts).toBe(T0);
  });
  it('only the first rating of a ride teaches the rate', () => {
    const ride = craving({
      ratings: [
        { ts: T0 + 2 * H, level: 4 },
        { ts: T0 + 3 * H, level: 1 },
      ],
    });
    expect(getUrgeState(urge, logsAt([T0]), [ride], [], T0 + 4 * H).learnedFrom).toBe(1);
  });
});

describe('sessions with an end', () => {
  const MIN = 60_000;
  const DAY = 24 * H;
  /** Four 42 min matches with 3 min between, every evening for 5 days. */
  const evenings = Array.from({ length: 5 }, (_, day) =>
    Array.from({ length: 4 }, (_, i) => {
      const timestamp = T0 + day * DAY + i * 45 * MIN;
      return { id: `${day}-${i}`, timestamp, endTimestamp: timestamp + 42 * MIN };
    }),
  ).flat();
  const lastEnd = evenings[evenings.length - 1].endTimestamp;
  const auto = { ...createCopingUrge('b', T0) };

  it('learns the time off between evenings, not between matches', () => {
    // 3 h minus the last 3 min of play a day: 24 h - 2 h 57 min
    expect(getLearnedFullInHours(evenings)).toBeCloseTo(21.05);
  });
  it('is at 0% when the last match ends and counts from there', () => {
    const state = getUrgeState(auto, evenings, [], [], lastEnd);
    expect(state.level).toBe(0);
    expect(state.lastDoneAt).toBe(lastEnd);
    expect(getUrgeState(auto, evenings, [], [], lastEnd + 3 * MIN).level).toBeLessThan(1);
  });
  it('does not build during the session, also after a check-in halfway', () => {
    const urge = { ...auto, fullInHours: 20 };
    const long = [{ timestamp: T0, endTimestamp: T0 + 3 * H }];
    const halfway = { id: 'c', behaviorId: 'b', ts: T0 + H, level: 80 };
    const state = getUrgeState(urge, long, [], [halfway], T0 + 5 * H, [T0 + 2 * H]);
    expect(state.samples[0].level).toBe(80);
    expect(state.learnedFrom).toBe(0);
    expect(state.level).toBeCloseTo(10);
  });
  it('None right after a long session does not change the rate', () => {
    const urge = { ...auto, fullInHours: 20 };
    const long = [{ timestamp: T0, endTimestamp: T0 + 3 * H }];
    const none = { id: 'c', behaviorId: 'b', ts: T0 + 3 * H + MIN, level: 0 };
    expect(getUrgeState(urge, long, [], [none], T0 + 4 * H).fullInHours).toBe(20);
  });
  it('an end before the start, or still ahead, is not trusted', () => {
    const urge = { ...auto, fullInHours: 20 };
    const odd = [{ timestamp: T0, endTimestamp: T0 - H }];
    expect(getUrgeState(urge, odd, [], [], T0 + 10 * H).level).toBeCloseTo(50);
    const ahead = [{ timestamp: T0, endTimestamp: T0 + 9 * H }];
    expect(getUrgeState(urge, ahead, [], [], T0 + H).lastDoneAt).toBe(T0 + H);
  });
  it('a give-in without a saved log is listed and counts as last done', () => {
    const gave = craving({ id: 'g', outcome: 'gaveIn', endedAt: T0 + 5 * H });
    expect(getUrgeHistory(auto, [], [gave], [], 10)).toEqual([{ key: 'gg', kind: 'did', ts: T0 + 5 * H }]);
    expect(getUrgeState(auto, [], [gave], [], T0 + 6 * H).lastDoneAt).toBe(T0 + 5 * H);
  });
});

describe('urge screen helpers', () => {
  const urge = { ...createCopingUrge('b', T0 - 100 * H), fullInHours: 20 };
  it('history lists check-ins, ride-outs and logs, newest first', () => {
    const rode = craving({ id: 'r', outcome: 'resisted', endedAt: T0 + 3 * H });
    const gave = craving({ id: 'g', outcome: 'gaveIn', endedAt: T0 + 5 * H });
    const entries = getUrgeHistory(
      urge,
      [{ id: 'l', timestamp: T0 + 5 * H }],
      [rode, gave],
      [{ id: 'c', behaviorId: 'b', ts: T0 + 4 * H, level: 60 }],
      10,
    );
    expect(entries.map(e => e.kind)).toEqual(['did', 'checkIn', 'rodeOut']);
    expect(entries[1]).toMatchObject({ level: 60, checkInId: 'c' });
  });
  it('chart data jumps at events and has a dot for each', () => {
    const data = getUrgeChartData(
      urge,
      [{ id: 'l', timestamp: T0 }],
      [],
      [{ id: 'c', behaviorId: 'b', ts: T0 + 2 * H, level: 80 }],
      T0 + 4 * H,
      72,
    );
    expect(data.dots).toEqual([
      { key: 'cc', x: -2, y: 80, kind: 'checkIn' },
      { key: 'll', x: -4, y: 0, kind: 'did' },
    ]);
    expect(data.points.at(-1)?.x).toBe(0);
    expect(Math.max(...data.points.map(p => p.y))).toBeGreaterThanOrEqual(80);
  });
  it('detail line says when it was last done without a doubled "ago"', () => {
    const clock = () => '9:40 PM';
    const elapsed = () => '5h 41m ago';
    expect(formatUrgeDetail({ lastDoneAt: T0 }, T0 + 6 * H, clock, elapsed)).toBe('Past your line · done 5h 41m ago');
    expect(formatUrgeDetail({ crossesLineAt: T0 + H, lastDoneAt: T0 }, T0, clock, elapsed, 'Fun')).toBe(
      'Hits line ~9:40 PM · copes for Fun',
    );
    expect(formatUrgeDetail({}, T0, clock, () => 'Just now')).toBe('Past your line · not done yet');
  });
  it('formats build time', () => {
    expect(formatBuildTime(0.5)).toBe('30 min');
    expect(formatBuildTime(9.5)).toBe('9h 30m');
    expect(formatBuildTime(30)).toBe('30h');
    expect(formatBuildTime(76)).toBe('3d 4h');
  });
});

describe('urge list', () => {
  it('reflects a check-in made at the moment the list is read, and none made later', () => {
    const behavior = { id: 'b', name: 'B', logs: [{ id: 'l', timestamp: T0 }] } as unknown as Parameters<
      typeof getCopingUrgeItems
    >[0][number];
    const urge = { ...createCopingUrge('b', T0 - H), fullInHours: 20 };
    const checkIns = [{ id: 'c', behaviorId: 'b', ts: T0 + 4 * H, level: 90 }];
    // A list read with a clock from before the check-in (a stale tick) misses it: the hook reads the clock afresh.
    expect(getCopingUrgeItems([behavior], [urge], [], checkIns, T0 + 4 * H - 1)[0].state.level).toBeCloseTo(20);
    expect(getCopingUrgeItems([behavior], [urge], [], checkIns, T0 + 4 * H)[0].state.level).toBe(90);
  });
});
