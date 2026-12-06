import type { LogEntry } from '../src/types/behavior';
import type { DeadlockMatch } from '../src/types/deadlock';
import {
  addMatchLogs,
  addSeenMatchIds,
  getMatchesToRemindAbout,
  getNewMatches,
  getReminderWaitMin,
  parseDeadlockAccountId,
  parseMatchHistory,
} from '../src/utils/deadlock-utils';

const MIN = 60_000;

function match(matchId: number, start: number, durationMin = 20): DeadlockMatch {
  return { matchId, start, end: start + durationMin * MIN };
}

describe('parseDeadlockAccountId', () => {
  it('accepts the plain account id', () => {
    expect(parseDeadlockAccountId('349344702')).toBe('349344702');
  });

  it('takes the id from a tracker link', () => {
    expect(parseDeadlockAccountId('http://blitz.gg/deadlock/profile/349344702')).toBe('349344702');
  });

  it('converts a Steam64 id', () => {
    expect(parseDeadlockAccountId('76561198309610430')).toBe('349344702');
    expect(parseDeadlockAccountId('https://steamcommunity.com/profiles/76561198309610430/')).toBe('349344702');
  });

  it('rejects text without an id', () => {
    expect(parseDeadlockAccountId('dleanjeans')).toBeUndefined();
    expect(parseDeadlockAccountId('')).toBeUndefined();
  });
});

describe('parseMatchHistory', () => {
  it('turns rows into matches, oldest first, and skips bad rows', () => {
    const matches = parseMatchHistory([
      { match_id: 2, start_time: 2000, match_duration_s: 600 },
      { match_id: 1, start_time: 1000, match_duration_s: 300 },
      { start_time: 3000 },
      null,
    ]);
    expect(matches).toEqual([
      { matchId: 1, start: 1_000_000, end: 1_300_000 },
      { matchId: 2, start: 2_000_000, end: 2_600_000 },
    ]);
  });

  it('returns nothing for a non-list response', () => {
    expect(parseMatchHistory({ error: 'x' })).toEqual([]);
  });
});

describe('seen matches', () => {
  it('only reports matches not seen before', () => {
    const matches = [match(1, 0), match(2, MIN)];
    expect(getNewMatches(matches, [1]).map(m => m.matchId)).toEqual([2]);
  });

  it('keeps the newest ids when over the cap', () => {
    expect(addSeenMatchIds([1, 2, 3], [match(4, 0), match(2, 0)], 3)).toEqual([2, 3, 4]);
  });
});

describe('addMatchLogs', () => {
  it('adds a timed log per new match and skips ones already logged', () => {
    const existing: LogEntry[] = [
      { id: 'a', timestamp: 0, endTimestamp: 1, source: 'deadlock', externalId: 'deadlock:1' },
    ];
    let next = 0;
    const logs = addMatchLogs(existing, [match(1, 0), match(2, 5 * MIN, 10)], () => `new-${next++}`);
    expect(logs).toHaveLength(2);
    expect(logs[1]).toMatchObject({
      id: 'new-0',
      timestamp: 5 * MIN,
      endTimestamp: 15 * MIN,
      source: 'deadlock',
      externalId: 'deadlock:2',
    });
  });

  it('returns the same array when nothing is new', () => {
    const existing: LogEntry[] = [{ id: 'a', timestamp: 0, externalId: 'deadlock:1' }];
    expect(addMatchLogs(existing, [match(1, 0)], () => 'x')).toBe(existing);
  });
});

describe('reminders', () => {
  const now = 10_000 * MIN;

  it('only reminds about matches that ended recently', () => {
    const recent = match(1, now - 30 * MIN, 20);
    const old = match(2, now - 5 * 60 * MIN, 20);
    expect(getMatchesToRemindAbout([old, recent], now)).toEqual([recent]);
  });

  it('counts down the delay from the end of the match', () => {
    const ended = match(1, now - 25 * MIN, 20);
    expect(getReminderWaitMin(ended, 10, now)).toBeCloseTo(5);
    expect(getReminderWaitMin(ended, 0, now)).toBeLessThan(0);
  });
});
