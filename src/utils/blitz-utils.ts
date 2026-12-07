import type { DeadlockMatch } from '../types/deadlock';
import { getMatchMode } from './deadlock-utils';

/** Blitz's own JSON API (what blitz.gg loads for a Deadlock profile). Public, no key; includes custom and bot matches. */
export const BLITZ_API_BASE = 'https://deadlock.v2.iesdev.com';

/** Matches fetched in one sync. Each match's JSON is 200-600 KB, so the rest wait for the next sync. */
export const BLITZ_MAX_FETCH_PER_SYNC = 12;
/** The first sync only brings in this many of the newest matches. */
export const BLITZ_FIRST_SYNC_LIMIT = 20;

export function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value != null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function num(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/** Match ids from `/deadlock/match_list/ids/{account}` (strings), newest first. */
export function parseBlitzMatchIds(json: unknown): number[] {
  if (!Array.isArray(json)) return [];
  const ids = json.map(Number).filter(id => Number.isFinite(id) && id > 0);
  return [...new Set(ids)].sort((a, b) => b - a);
}

/**
 * Which match ids to download details for, newest first. On the first sync only the newest few are taken and
 * the rest are skipped for good. After that: every id not seen yet, plus (when a behaviour is chosen) ids seen
 * but never logged, at most `maxFetch` per sync.
 */
export function selectBlitzMatchIds(options: {
  ids: number[];
  seenIds: number[];
  loggedIds: number[];
  hasBehavior: boolean;
  firstSync: boolean;
  maxFetch?: number;
  firstSyncLimit?: number;
}): { fetch: number[]; skip: number[] } {
  const { ids, hasBehavior, firstSync, maxFetch = BLITZ_MAX_FETCH_PER_SYNC } = options;
  const firstSyncLimit = options.firstSyncLimit ?? BLITZ_FIRST_SYNC_LIMIT;
  if (firstSync) return { fetch: ids.slice(0, firstSyncLimit), skip: ids.slice(firstSyncLimit) };
  const seen = new Set(options.seenIds);
  const logged = new Set(options.loggedIds);
  const needed = ids.filter(id => !seen.has(id) || (hasBehavior && !logged.has(id)));
  return { fetch: needed.slice(0, maxFetch), skip: [] };
}

/**
 * A DeadlockMatch for this account from Blitz's `/deadlock/match/{id}` JSON, read the way Valve's match
 * metadata is laid out (`match_info` with `players`, `winning_team`, `duration_s`, `start_time`…). Undefined when
 * the account isn't in the match or a needed field is missing.
 */
export function parseBlitzMatch(json: unknown, accountId: string, fallbackMatchId?: number): DeadlockMatch | undefined {
  const info = asRecord(asRecord(json)?.match_info);
  if (!info || !Array.isArray(info.players)) return undefined;
  const player = info.players.map(asRecord).find(entry => String(entry?.account_id) === accountId);
  const startSeconds = num(info.start_time);
  const heroId = num(player?.hero_id);
  if (!player || startSeconds == null || heroId == null) return undefined;
  const team = num(player.team);
  const winner = num(info.winning_team);
  const botDifficulty = num(info.bot_difficulty) ?? 0;
  const mode = getMatchMode(info.game_mode, info.match_mode);
  const start = startSeconds * 1000;
  return {
    matchId: num(info.match_id) ?? fallbackMatchId ?? 0,
    start,
    end: start + Math.max(0, num(info.duration_s) ?? 0) * 1000,
    heroId,
    mode: botDifficulty > 0 && mode === 'standard' ? 'bot' : mode,
    won: team != null && winner != null ? team === winner : undefined,
    kills: num(player.kills) ?? 0,
    deaths: num(player.deaths) ?? 0,
    assists: num(player.assists) ?? 0,
  };
}
