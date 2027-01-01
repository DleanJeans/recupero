import type { BehaviorEntry, LogEntry } from '../src/types/behavior';
import type { CravingLog } from '../src/types/craving';
import type { Identity } from '../src/types/identity';
import { getCalendarVoteMetrics } from '../src/utils/calendar-metrics';
import { getFillFrames, getIdentityFills, MAX_FILL_VOTES, mergeIdentityFills } from '../src/utils/identity-fill-utils';
import { getTubeLayout } from '../src/utils/identity-layout-utils';
import {
  cleanIdentityText,
  formatBehaviorVotes,
  formatVotesLeft,
  getDefaultVoteMode,
  getIdentitiesOfBehavior,
  getIdentityStats,
  getIdentityVotes,
  getVoteBar,
  getVoteProgress,
  groupVotesByDay,
  makeCategoryVoter,
  replaceIdentityRest,
  splitIdentityText,
  stackVotes,
  withoutDecay,
} from '../src/utils/identity-utils';
import { getDecayedLogs } from '../src/utils/xp-utils';

const CUTOFF = 4;
const at = (day: number, hour: number) => new Date(2027, 0, day, hour).getTime();
const log = (id: string, timestamp: number, extra: Partial<LogEntry> = {}): LogEntry => ({ id, timestamp, ...extra });
const behavior = (id: string, logs: LogEntry[], extra: Partial<BehaviorEntry> = {}): BehaviorEntry => ({
  id,
  name: id,
  type: 'desirable',
  lastTimestamp: null,
  metadata: {},
  logs,
  cooldownMinutes: 0,
  ...extra,
});
const craving = (id: string, outcome: CravingLog['outcome'], endedAt: number): CravingLog => ({
  id,
  behaviorId: 'smoke',
  startedAt: endedAt - 1000,
  endedAt,
  rideMs: 0,
  ratings: [],
  outcome,
});
const identity = (voters: Identity['voters']): Identity => ({
  id: 'i1',
  icon: '🧭',
  text: 'who takes care of my body',
  color: '#4ade80',
  voters,
  createdAt: 0,
});

describe('getVoteProgress', () => {
  it('reaches each rank at the agreed totals', () => {
    const totals = [10, 25, 45, 75, 115, 165, 225, 300, 400];
    totals.forEach((total, index) => {
      expect(getVoteProgress(total - 1).level).toBe(index);
      expect(getVoteProgress(total)).toMatchObject({ level: index + 1, at: 0 });
    });
  });
  it('adds a plus every 100 votes past SSS+', () => {
    expect(getVoteProgress(450)).toEqual({ level: 9, at: 50, of: 100 });
    expect(getVoteProgress(500).level).toBe(10);
  });
  it('keeps the bright end inside the filled part right after a rank up', () => {
    expect(getVoteBar({ ...getVoteProgress(11), today: 4 })).toEqual({ fill: 1 / 15, today: 1 / 15 });
  });
});

describe('getIdentityVotes', () => {
  const water = behavior('water', [log('a', at(1, 9)), log('b', at(1, 12)), log('c', at(2, 2)), log('d', at(2, 8))]);

  it('counts every log, or the first of each day by the cut-off', () => {
    const count = (mode: 'log' | 'day') => getIdentityVotes([{ behaviorId: 'water', mode }], [water], [], CUTOFF, []);
    expect(count('log').map(vote => vote.id)).toEqual(['d', 'c', 'b', 'a']);
    // 2 AM still belongs to the day before
    expect(count('day').map(vote => vote.id)).toEqual(['d', 'a']);
  });
  it('leaves out logs made for the ingredients of a meal', () => {
    const egg = behavior('egg', [log('a', at(1, 9)), log('b', at(1, 9), { batchBehaviorId: 'meal' })]);
    expect(getIdentityVotes([{ behaviorId: 'egg', mode: 'log' }], [egg], [], CUTOFF, [])).toHaveLength(1);
  });
  it('counts only ridden-out urges in urge mode, not the logs', () => {
    const smoke = behavior('smoke', [log('x', at(1, 9))]);
    const cravings = [
      craving('r', 'resisted', at(1, 10)),
      craving('d', 'redirected', at(1, 11)),
      craving('g', 'gaveIn', at(1, 12)),
      craving('open', undefined, at(1, 13)),
    ];
    const votes = getIdentityVotes([{ behaviorId: 'smoke', mode: 'urge' }], [smoke], cravings, CUTOFF, []);
    expect(votes.map(vote => vote.id)).toEqual(['d', 'r']);
  });
  it('drops the votes of a deleted behavior', () => {
    expect(getIdentityVotes([{ behaviorId: 'gone', mode: 'log' }], [water], [], CUTOFF, [])).toEqual([]);
  });
  it('counts today and groups by day', () => {
    const votes = getIdentityVotes([{ behaviorId: 'water', mode: 'log' }], [water], [], CUTOFF, []);
    expect(getIdentityStats(votes, '2027-01-02', CUTOFF)).toEqual({ level: 0, at: 4, of: 10, count: 4, today: 1 });
    expect(groupVotesByDay(votes, CUTOFF).map(day => [day.title, day.data.length])).toEqual([
      ['2027-01-02', 1],
      ['2027-01-01', 3],
    ]);
    expect(getCalendarVoteMetrics(votes, CUTOFF)['2027-01-01']).toEqual({ type: 'votes', value: 3 });
  });
});

describe('behavior side', () => {
  it('starts auto-tracked behaviors at 1 a day and bad habits at resisted urges', () => {
    expect(getDefaultVoteMode(behavior('a', []))).toBe('log');
    const autoTrackSite = { domain: 'a.com', syncedUntil: 0 };
    expect(getDefaultVoteMode(behavior('a', [], { autoTrackSite }))).toBe('day');
    expect(getDefaultVoteMode(behavior('a', [], { type: 'undesirable' }))).toBe('urge');
  });
  it('says what a behavior voted', () => {
    const each = identity([{ behaviorId: 'water', mode: 'log' }]);
    const daily = identity([{ behaviorId: 'water', mode: 'day' }]);
    const drunk = (n: number) =>
      behavior(
        'water',
        [...Array(n).keys()].map(i => log(`w${i}`, at(2, 9 + i))),
      );
    expect(formatBehaviorVotes([each], drunk(1), '2027-01-02', CUTOFF)).toBe('1 vote today');
    expect(formatBehaviorVotes([daily], drunk(3), '2027-01-02', CUTOFF)).toBe('Voted today');
    expect(formatBehaviorVotes([daily], drunk(0), '2027-01-02', CUTOFF)).toBe('No vote yet today');
    expect(formatBehaviorVotes([each], drunk(2), '2027-01-02', CUTOFF, false)).toBe('2 votes');
    expect(getIdentitiesOfBehavior([identity([{ behaviorId: 'water', mode: 'urge' }])], behavior('water', []))).toEqual(
      [],
    );
  });
  it('tidies the sentence', () => {
    expect(cleanIdentityText("  I'm someone who  finishes things ")).toBe('who finishes things');
    expect(cleanIdentityText('I’m someone who reads')).toBe('who reads');
    expect(cleanIdentityText("who I'm someone who reads")).toBe('who reads');
    expect(cleanIdentityText('who who reads')).toBe('who reads');
    expect(cleanIdentityText('who whose word counts')).toBe('whose word counts');
    expect(cleanIdentityText('who whole-heartedly cooks')).toBe('who whole-heartedly cooks');
    expect(cleanIdentityText('who ')).toBe('');
  });

  it('shows "who" in the label, not in the words after it', () => {
    const who = "I'm someone who";
    expect(splitIdentityText('')).toEqual({ prefix: who, rest: '' });
    expect(splitIdentityText('who reads ')).toEqual({ prefix: who, rest: 'reads ' });
    expect(splitIdentityText('people can count on')).toEqual({ prefix: "I'm someone", rest: 'people can count on' });
    expect(splitIdentityText('whose word counts').prefix).toBe("I'm someone");
    expect(replaceIdentityRest('', 'r')).toBe('who r');
    expect(replaceIdentityRest('who r', 're')).toBe('who re');
    expect(replaceIdentityRest('who r', '')).toBe('');
    expect(replaceIdentityRest('people can', 'people can count')).toBe('people can count');
  });
});

describe('a shortest log', () => {
  const HOUR = 3_600_000;
  const night = (id: string, day: number, hours: number, asleepMinutes?: number) =>
    log(id, at(day, 5), {
      endTimestamp: at(day, 5) + hours * HOUR,
      ...(asleepMinutes != null && { sleep: { asleepMinutes } }),
    });
  const sleep = behavior('sleep', [
    night('long', 1, 8),
    night('short', 2, 6),
    night('awake', 3, 8, 380),
    night('exact', 4, 9, 420),
  ]);
  const voter = { behaviorId: 'sleep', mode: 'log', minMinutes: 420 } as const;

  it('lets only long enough logs vote, by time asleep when it is known', () => {
    expect(getIdentityVotes([voter], [sleep], [], CUTOFF, []).map(({ id }) => id)).toEqual(['exact', 'long']);
    expect(getIdentityVotes([{ ...voter, minMinutes: undefined }], [sleep], [], CUTOFF, [])).toHaveLength(4);
  });

  it('votes once a day with the first long enough log', () => {
    const naps = behavior('sleep', [night('nap', 1, 1), log('night', at(1, 12), { endTimestamp: at(1, 20) })]);
    expect(getIdentityVotes([{ ...voter, mode: 'day' }], [naps], [], CUTOFF, []).map(({ id }) => id)).toEqual([
      'night',
    ]);
  });

  it("says no vote for a day whose log was too short, and doesn't say it already voted", () => {
    const me = identity([{ ...voter, mode: 'day' }]);
    expect(formatBehaviorVotes([me], sleep, '2027-01-02', CUTOFF)).toBe('No vote yet today');
    expect(formatBehaviorVotes([me], sleep, '2027-01-04', CUTOFF)).toBe('Voted today');
    const before = { behaviors: [behavior('sleep', [night('long', 2, 8)])], cravings: [] };
    const nap = log('nap', at(2, 15), { endTimestamp: at(2, 16) });
    const after = { behaviors: [behavior('sleep', [night('long', 2, 8), nap])], cravings: [] };
    expect(getIdentityFills([me], before, after, at(2, 17), CUTOFF)).toEqual([]);
  });
});

describe('logs that decayed', () => {
  const daily = { xpEnabled: true, xpDecay: { every: 1, unit: 'days' } } as const;
  // The 3rd and 4th were missed: the two oldest days are gone
  const logs = [log('a', at(1, 9)), log('a2', at(1, 12)), log('b', at(2, 9)), log('c', at(5, 9)), log('d', at(6, 9))];
  const read = behavior('read', logs, daily);
  const voter = { behaviorId: 'read', mode: 'log' } as const;
  const ids = (entry: BehaviorEntry, now: number) =>
    getIdentityVotes([voter], [entry], [], CUTOFF, [], now).map(({ id }) => id);

  it('no longer vote, and more go as time passes', () => {
    const decayed = new Set(getDecayedLogs(read, at(6, 10), CUTOFF).map(({ id }) => id));
    expect(decayed.size).toBe(3);
    expect(ids(read, at(6, 10))).toEqual(['d', 'c']);
    expect(ids(read, at(8, 10))).toEqual(['d']);
    expect(ids(read, at(6, 10))).toEqual(['d', 'c']);
  });

  it('keep voting without decay or with XP off', () => {
    expect(ids(withoutDecay(read), at(6, 10))).toHaveLength(5);
    expect(ids({ ...read, xpEnabled: undefined }, at(6, 10))).toHaveLength(5);
    expect(formatVotesLeft(2, 5)).toBe('2 votes · 3 decayed');
    expect(formatVotesLeft(1, 1)).toBe('1 vote');
  });

  it('a new log after a gap still fills the bar by one', () => {
    const before = { behaviors: [{ ...read, logs: logs.slice(0, 3) }], cravings: [] };
    const after = { behaviors: [{ ...read, logs: logs.slice(0, 4) }], cravings: [] };
    expect(getIdentityFills([identity([voter])], before, after, at(5, 9), CUTOFF)).toMatchObject([{ from: 0, to: 1 }]);
  });
});

describe('votes of one day', () => {
  it('stacks the ones a behavior gave more than once', () => {
    const vote = (id: string, behaviorId: string) => ({ id, behaviorId, timestamp: 0 });
    const stacks = stackVotes([
      vote('1', 'squat'),
      vote('2', 'sleep'),
      vote('3', 'squat'),
      { ...vote('4', 'squat'), urge: true },
    ]);
    expect(stacks.map(({ vote: { id }, times }) => [id, times])).toEqual([
      ['1', 2],
      ['2', 1],
      ['4', 1],
    ]);
  });
});

describe('a whole category', () => {
  const member = (id: string, logs: LogEntry[], extra: Partial<BehaviorEntry> = {}) =>
    ({ ...behavior(id, logs), categoryId: 'gym', ...extra }) as BehaviorEntry;
  const squat = member('squat', [log('s1', at(1, 9)), log('s2', at(2, 10))]);
  const bench = member('bench', [log('b1', at(1, 8)), log('b2', at(2, 11))]);
  const skip = member('skip', [log('x', at(1, 7))], { type: 'undesirable' });
  const all = [squat, bench, skip, behavior('water', [log('w', at(1, 9))])];
  const voter = makeCategoryVoter('gym', all);
  const ids = (voters: IdentityVoter[], behaviors = all) =>
    getIdentityVotes(voters, behaviors, [], CUTOFF, []).map(({ id }) => id);

  it('counts every behavior in it except ones to avoid', () => {
    expect(voter).toEqual({ behaviorId: 'category:gym', categoryId: 'gym', mode: 'log' });
    expect(ids([voter])).toEqual(['b2', 's2', 's1', 'b1']);
    expect(ids([{ ...voter, mode: 'day' }])).toEqual(['s2', 'b1']);
    expect(ids([voter], [...all, member('new', [log('n', at(3, 9))])])[0]).toBe('n');
  });

  it('leaves a behavior with its own rule to that rule', () => {
    expect(ids([voter, { behaviorId: 'squat', mode: 'log' }])).toHaveLength(4);
    expect(ids([voter, { behaviorId: 'squat', mode: 'urge' }])).toEqual(['b2', 'b1']);
  });

  it('shows on its behaviors and says when the day had voted', () => {
    const me = identity([{ ...voter, mode: 'day' }]);
    expect(getIdentitiesOfBehavior([me], squat)).toEqual([me]);
    expect(getIdentitiesOfBehavior([me], skip)).toEqual([]);
    expect(formatBehaviorVotes([identity([voter])], squat, '2027-01-02', CUTOFF)).toBe('1 vote today');
    const more = member('bench', [...bench.logs, log('b3', at(2, 12))]);
    const [fill] = getIdentityFills(
      [me],
      { behaviors: all, cravings: [] },
      { behaviors: [squat, more, skip], cravings: [] },
      at(2, 13),
      CUTOFF,
    );
    expect(fill).toMatchObject({ behaviorId: 'bench', from: 2, to: 2 });
  });
});

describe('getIdentityFills', () => {
  const now = at(2, 10);
  const source = (...behaviors: BehaviorEntry[]) => ({ behaviors, cravings: [] });
  const old = log('a', at(1, 9));
  const fresh = log('b', now);
  const each = identity([{ behaviorId: 'water', mode: 'log' }]);
  const daily = identity([{ behaviorId: 'water', mode: 'day' }]);
  const fills = (who: Identity, before: LogEntry[], after: LogEntry[]) =>
    getIdentityFills([who], source(behavior('water', before)), source(behavior('water', after)), now, CUTOFF);

  it('fills the bar by the new log', () => {
    expect(fills(each, [old], [old, fresh])).toEqual([
      { identityId: 'i1', behaviorId: 'water', from: 1, to: 2, todayFrom: 0, todayTo: 1 },
    ]);
  });
  it('fills nothing for a deleted or edited log, or an import', () => {
    expect(fills(each, [old, fresh], [old])).toEqual([]);
    expect(fills(each, [old], [{ ...old, timestamp: now }])).toEqual([]);
    const many = Array.from({ length: MAX_FILL_VOTES + 1 }, (_, i) => log(`m${i}`, now + i));
    expect(fills(each, [], many)).toEqual([]);
  });
  it('tells when the day had already voted, but not for auto-tracked logs', () => {
    const second = log('c', now + 1);
    expect(fills(daily, [fresh], [fresh, second])).toMatchObject([{ from: 1, to: 1, behaviorId: 'water' }]);
    expect(fills(daily, [fresh], [fresh, { ...second, source: 'app-usage' }])).toEqual([]);
  });
  it('fills by a ridden-out urge', () => {
    const smoke = behavior('smoke', []);
    const who = identity([{ behaviorId: 'smoke', mode: 'urge' }]);
    const after = { behaviors: [smoke], cravings: [craving('r', 'resisted', now)] };
    expect(getIdentityFills([who], source(smoke), after, now, CUTOFF)).toMatchObject([{ from: 0, to: 1 }]);
  });
  it('joins waiting fills of one bar', () => {
    const fill = { identityId: 'i1', from: 1, to: 2, todayFrom: 0, todayTo: 1 };
    expect(mergeIdentityFills([fill], [{ ...fill, from: 2, to: 3, todayFrom: 1, todayTo: 2 }])).toEqual([
      { ...fill, to: 3, todayTo: 2 },
    ]);
  });
  it('stops at a full bar on a rank up', () => {
    const { start, end, ranksUp, level } = getFillFrames({
      identityId: 'i1',
      from: 9,
      to: 10,
      todayFrom: 1,
      todayTo: 2,
    });
    expect(start).toMatchObject({ level: 0, at: 9, of: 10 });
    expect(end).toMatchObject({ level: 0, at: 10, of: 10, today: 2 });
    expect([ranksUp, level]).toEqual([true, 1]);
  });
});

describe('getTubeLayout', () => {
  it('puts four tubes across a phone', () => {
    const layout = getTubeLayout(380, 915, 4);
    expect(layout).toEqual({ columns: 4, itemWidth: 87, tubeHeight: 360 });
    expect(getTubeLayout(380, 915, 2).itemWidth).toBe(87);
    expect(getTubeLayout(380, 915, 7).tubeHeight).toBeLessThan(360);
  });
  it('spreads out on a wide window without stretching', () => {
    const layout = getTubeLayout(1100, 700, 7);
    expect(layout.columns).toBe(7);
    expect(layout.itemWidth).toBeLessThanOrEqual(150);
  });
});
