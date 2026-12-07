import type { LogEntry } from '../src/types/behavior';
import type { DeadlockMatch } from '../src/types/deadlock';
import {
  applyProbeMessage,
  EMPTY_PROBE,
  formatProbeReport,
  looksLikeChallenge,
  summarizeJson,
} from '../src/utils/blitz-probe-utils';
import { parseBlitzMatch, parseBlitzMatchIds, selectBlitzMatchIds } from '../src/utils/blitz-utils';
import {
  addMatchLogs,
  addSeenMatchIds,
  fillMatchDetails,
  formatKda,
  getHeroImageUrl,
  getHeroImageUrls,
  getHeroName,
  getMatchesToRemindAbout,
  getMatchMode,
  getMatchWon,
  getNewMatches,
  getReminderWaitMin,
  mergeSyncedMatches,
  parseDeadlockAccountId,
  parseHeroCodes,
  parseHeroNames,
  parseMatchHistory,
} from '../src/utils/deadlock-utils';

const MIN = 60_000;

function match(matchId: number, start: number, durationMin = 20): DeadlockMatch {
  return {
    matchId,
    start,
    end: start + durationMin * MIN,
    heroId: 66,
    mode: 'standard',
    won: true,
    kills: 5,
    deaths: 2,
    assists: 9,
  };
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
    expect(matches.map(m => [m.matchId, m.start, m.end])).toEqual([
      [1, 1_000_000, 1_300_000],
      [2, 2_000_000, 2_600_000],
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

describe('match details', () => {
  it('reads hero, result, mode and KDA from a history row', () => {
    const [parsed] = parseMatchHistory([
      {
        match_id: 7,
        start_time: 100,
        match_duration_s: 60,
        hero_id: 64,
        game_mode: 4,
        match_mode: 1,
        player_team: 1,
        match_result: 0,
        player_kills: 4,
        player_deaths: 2,
        player_assists: 2,
      },
    ]);
    expect(parsed).toMatchObject({ heroId: 64, mode: 'street-brawl', won: false, kills: 4, deaths: 2, assists: 2 });
    expect(formatKda(parsed)).toBe('4/2/2');
  });

  it('tells the modes apart', () => {
    expect(getMatchMode(1, 1)).toBe('standard');
    expect(getMatchMode(4, 1)).toBe('street-brawl');
    expect(getMatchMode(1, 3)).toBe('bot');
    expect(getMatchMode(1, 2)).toBe('custom');
  });

  it('decides the result from the winning team, falling back to the outcome', () => {
    expect(getMatchWon({ player_team: 0, match_result: 0 })).toBe(true);
    expect(getMatchWon({ player_team: 0, match_result: 1 })).toBe(false);
    expect(getMatchWon({ player_match_outcome: 1 })).toBe(true);
    expect(getMatchWon({ player_match_outcome: 2 })).toBe(false);
    expect(getMatchWon({})).toBeUndefined();
  });

  it('reads hero names', () => {
    expect(parseHeroNames([{ id: 66, name: 'Paige' }, { id: 'x' }, null])).toEqual({ 66: 'Paige' });
    expect(parseHeroNames({})).toEqual({});
  });

  it('fills details on logs that lack them and leaves others alone', () => {
    const old: LogEntry = { id: 'a', timestamp: 0, externalId: 'deadlock:1' };
    const done: LogEntry = {
      id: 'b',
      timestamp: 0,
      externalId: 'deadlock:2',
      deadlock: { heroId: 1, mode: 'standard', kills: 0, deaths: 0, assists: 0 },
    };
    const logs = fillMatchDetails([old, done], [match(1, 0), match(2, 0)]);
    expect(logs[0].deadlock).toMatchObject({ heroId: 66, kills: 5 });
    expect(logs[1]).toBe(done);
    expect(fillMatchDetails(logs, [match(1, 0)])).toBe(logs);
  });
});

describe('getHeroName', () => {
  it('prefers fetched names, then the built-in list, then the id', () => {
    expect(getHeroName({ 66: 'Fetched' }, 66)).toBe('Fetched');
    expect(getHeroName({}, 66)).toBe('Victor');
    expect(getHeroName({}, 9999)).toBe('Hero 9999');
  });
});

describe('hero portraits', () => {
  it('reads portrait codes from class names', () => {
    expect(parseHeroCodes([{ id: 18, class_name: 'hero_digger' }, { id: 2 }, null])).toEqual({ 18: 'digger' });
    expect(parseHeroCodes({})).toEqual({});
  });

  it('builds the card url from the API code, the built-in code or the name', () => {
    const base = 'https://assets-bucket.deadlock-api.com/assets-api-res/images/heroes';
    expect(getHeroImageUrl({ 18: 'digger' }, 18, 'Mo & Krill')).toBe(`${base}/digger_card.webp`);
    expect(getHeroImageUrl({}, 18, 'Mo & Krill')).toBe(`${base}/digger_card.webp`);
    expect(getHeroImageUrl({}, 88, 'Baba')).toBe(`${base}/baba_card.webp`);
    expect(getHeroImageUrl({}, 17, 'Grey Talon')).toBe(`${base}/orion_card.webp`);
    expect(getHeroImageUrls({ 8: 'forge' }, 8, 'McGinnis')[0]).toBe(`${base}/engineer_card.webp`);
    expect(getHeroImageUrls({}, 78, 'Dead Man Danny')[0]).toBe(`${base}/deadpack_card.webp`);
    expect(getHeroImageUrls({}, 85, 'Solomon')[0]).toBe(`${base}/chessmaster_card.webp`);
    expect(getHeroImageUrls({}, 6, 'Abrams')).toContain(`${base}/abrams_card.webp`);
  });
});

describe('blitz probe', () => {
  it('collects page text and network calls and skips static files', () => {
    let state = applyProbeMessage(
      EMPTY_PROBE,
      JSON.stringify({ t: 'net', k: 'fetch', u: 'https://x/api/matches', s: 200, n: 10, p: '{}' }),
    );
    state = applyProbeMessage(
      state,
      JSON.stringify({ t: 'net', k: 'xhr', u: 'https://x/app.js', s: 200, n: 5, p: '' }),
    );
    state = applyProbeMessage(state, 'not json');
    state = applyProbeMessage(state, JSON.stringify({ t: 'dom', href: 'https://x', title: 'Profile', n: 3, p: 'abc' }));
    expect(state.net).toHaveLength(1);
    expect(state.dom).toMatchObject({ title: 'Profile', textLength: 3, text: 'abc' });
    expect(formatProbeReport('https://x', state)).toContain('200 fetch 10B https://x/api/matches');
  });

  it('spots a bot check page', () => {
    expect(looksLikeChallenge('Just a moment...')).toBe(true);
    expect(looksLikeChallenge('Victory 10/3/14')).toBe(false);
  });
});

describe('summarizeJson', () => {
  it('outlines objects, arrays and long strings', () => {
    const text = summarizeJson({ id: 7, name: 'x'.repeat(60), tags: ['a', 'b'], deep: { a: { b: { c: 1 } } } });
    expect(text).toContain('id: 7');
    expect(text).toContain('tags: [2 items] first: "a"');
    expect(text).toContain('…"');
    expect(text).toContain('{1 keys}');
  });
});

describe('parseBlitzMatch', () => {
  const json = {
    match_info: {
      match_id: 149821995,
      start_time: 1000,
      duration_s: 1192,
      winning_team: 1,
      game_mode: 1,
      match_mode: 1,
      bot_difficulty: 3,
      players: [
        { account_id: 5, team: 0, hero_id: 1 },
        { account_id: 349344702, team: 1, hero_id: 66, kills: 5, deaths: 2, assists: 17 },
      ],
    },
  };

  it("reads this account's hero, result, KDA and a bot game", () => {
    expect(parseBlitzMatch(json, '349344702')).toEqual({
      matchId: 149821995,
      start: 1_000_000,
      end: 2_192_000,
      heroId: 66,
      mode: 'bot',
      won: true,
      kills: 5,
      deaths: 2,
      assists: 17,
    });
  });

  it('gives up when the account or a field is missing', () => {
    expect(parseBlitzMatch(json, '1')).toBeUndefined();
    expect(parseBlitzMatch({}, '349344702')).toBeUndefined();
  });
});

describe('Blitz sync selection', () => {
  const ids = parseBlitzMatchIds(['5', '9', '7', '9', 'x', '3']);

  it('sorts ids newest first and drops junk', () => {
    expect(ids).toEqual([9, 7, 5, 3]);
    expect(parseBlitzMatchIds({})).toEqual([]);
  });

  it('takes only the newest few on the first sync and skips the rest', () => {
    expect(
      selectBlitzMatchIds({ ids, seenIds: [], loggedIds: [], hasBehavior: true, firstSync: true, firstSyncLimit: 2 }),
    ).toEqual({ fetch: [9, 7], skip: [5, 3] });
  });

  it('fetches unseen ids, and unlogged ones once a behavior is chosen, capped per sync', () => {
    const base = { ids, seenIds: [9, 7, 5], loggedIds: [9], firstSync: false };
    expect(selectBlitzMatchIds({ ...base, hasBehavior: false })).toEqual({ fetch: [3], skip: [] });
    expect(selectBlitzMatchIds({ ...base, hasBehavior: true })).toEqual({ fetch: [7, 5, 3], skip: [] });
    expect(selectBlitzMatchIds({ ...base, hasBehavior: true, maxFetch: 2 })).toEqual({ fetch: [7, 5], skip: [] });
  });
});

describe('mergeSyncedMatches', () => {
  it('keeps earlier matches, downgrades their status and keeps the newest', () => {
    const earlier = [{ ...match(1, 1 * MIN), status: 'new' as const }];
    const latest = [{ ...match(2, 2 * MIN), status: 'new' as const }];
    const merged = mergeSyncedMatches(earlier, latest);
    expect(merged.map(m => [m.matchId, m.status])).toEqual([
      [1, 'logged'],
      [2, 'new'],
    ]);
  });
});
