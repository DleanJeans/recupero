import { DEADLOCK_HERO_ALT_CODES, DEADLOCK_HERO_CODES, DEADLOCK_HERO_NAMES } from '../data/deadlock-heroes';
import type { LogEntry } from '../types/behavior';
import type { DeadlockMatch, DeadlockMatchDetails, DeadlockMode, SyncedDeadlockMatch } from '../types/deadlock';
import { getLogEndTimestamp } from './log-utils';

export const DEADLOCK_API_BASE = 'https://api.deadlock-api.com/v1';
export const DEADLOCK_ASSETS_BASE = 'https://assets.deadlock-api.com/v2';

/** Steam64 ids are this much larger than the 32-bit account id Deadlock uses. */
const STEAM64_BASE = BigInt('76561197960265728');
export const MAX_SEEN_MATCH_IDS = 500;
/** A match that ended longer ago than this no longer fires "after a Deadlock match" reminders. */
export const MATCH_REMINDER_WINDOW_MS = 45 * 60_000;
export const DEADLOCK_SYNC_GAP_MS = 2 * 60_000;
export const DEFAULT_DEADLOCK_REMINDER_DELAY_MIN = 0;

export function getMatchExternalId(matchId: number): string {
  return `deadlock:${matchId}`;
}

/**
 * The 32-bit Deadlock account id from what the user pasted: the number itself, a Steam64 id, or a tracker /
 * Steam profile link (blitz.gg/deadlock/profile/123, steamcommunity.com/profiles/7656…). Undefined when none fits.
 */
export function parseDeadlockAccountId(input: string): string | undefined {
  const numbers = input.match(/\d{5,20}/g);
  if (!numbers) return undefined;
  const digits = numbers[numbers.length - 1];
  if (digits.length >= 16) {
    try {
      const id = BigInt(digits) - STEAM64_BASE;
      return id > BigInt(0) ? id.toString() : undefined;
    } catch {
      return undefined;
    }
  }
  return String(Number.parseInt(digits, 10));
}

export const DEADLOCK_MODE_LABEL: Record<DeadlockMode, string> = {
  standard: 'Standard',
  'street-brawl': 'Street Brawl',
  custom: 'Custom',
  bot: 'Custom (Bot)',
};

const GAME_MODE_STREET_BRAWL = 4;
const MATCH_MODE_PRIVATE_LOBBY = 2;
const MATCH_MODE_COOP_BOT = 3;

/** From the API's `game_mode` (4 = Street Brawl) and `match_mode` (2 = private lobby, 3 = co-op vs bots). */
export function getMatchMode(gameMode: unknown, matchMode: unknown): DeadlockMode {
  if (gameMode === GAME_MODE_STREET_BRAWL) return 'street-brawl';
  if (matchMode === MATCH_MODE_COOP_BOT) return 'bot';
  if (matchMode === MATCH_MODE_PRIVATE_LOBBY) return 'custom';
  return 'standard';
}

/** Whether the player's team won: `match_result` is the winning team. Falls back to `player_match_outcome` (1 = win, 2 = loss). */
export function getMatchWon(row: Record<string, unknown>): boolean | undefined {
  const team = toNumber(row.player_team);
  const winner = toNumber(row.match_result);
  if (team != null && winner != null) return team === winner;
  const outcome = toNumber(row.player_match_outcome);
  return outcome === 1 ? true : outcome === 2 ? false : undefined;
}

/** The hero's name from the fetched list, else the built-in one, else "Hero 64". */
export function getHeroName(heroNames: Record<number, string>, heroId: number): string {
  return heroNames[heroId] ?? DEADLOCK_HERO_NAMES[heroId] ?? `Hero ${heroId}`;
}

export function formatKda(details: Pick<DeadlockMatchDetails, 'kills' | 'deaths' | 'assists'>): string {
  return `${details.kills}/${details.deaths}/${details.assists}`;
}

/** The match details stored on a log. */
export function getMatchDetails(match: DeadlockMatch): DeadlockMatchDetails {
  const { heroId, mode, won, kills, deaths, assists } = match;
  const details: DeadlockMatchDetails = { heroId, mode, kills, deaths, assists };
  if (won != null) details.won = won;
  return details;
}

/** Hero names by id from the Deadlock assets API's hero list (`[{ id, name }, …]`). */
export function parseHeroNames(json: unknown): Record<number, string> {
  const names: Record<number, string> = {};
  if (!Array.isArray(json)) return names;
  for (const item of json) {
    if (item == null || typeof item !== 'object') continue;
    const { id, name } = item as Record<string, unknown>;
    if (typeof id === 'number' && typeof name === 'string' && name.trim()) names[id] = name.trim();
  }
  return names;
}

/** Hero portrait codes by id from the assets API hero list (`class_name: "hero_digger"` gives "digger"). */
export function parseHeroCodes(json: unknown): Record<number, string> {
  const codes: Record<number, string> = {};
  if (!Array.isArray(json)) return codes;
  for (const item of json) {
    if (item == null || typeof item !== 'object') continue;
    const { id, class_name: className } = item as Record<string, unknown>;
    if (typeof id !== 'number' || typeof className !== 'string') continue;
    const code = className.replace(/^hero_/, '').trim();
    if (code) codes[id] = code;
  }
  return codes;
}

export const DEADLOCK_CARD_BASE = 'https://assets-bucket.deadlock-api.com/assets-api-res/images/heroes';

/** The hero's portrait card: the API's code, else the built-in internal code, else the lower-cased name. */
export function getHeroImageUrl(heroCodes: Record<number, string>, heroId: number, heroName: string): string {
  const code = heroCodes[heroId] ?? DEADLOCK_HERO_CODES[heroId] ?? heroName.toLowerCase().replace(/[^a-z]/g, '');
  return `${DEADLOCK_CARD_BASE}/${code}_card.webp`;
}

/** Every card URL worth trying for a hero, best guess first, without duplicates. */
export function getHeroImageUrls(heroCodes: Record<number, string>, heroId: number, heroName: string): string[] {
  const codes = [
    DEADLOCK_HERO_CODES[heroId],
    heroCodes[heroId],
    ...(DEADLOCK_HERO_ALT_CODES[heroId] ?? []),
    heroName.toLowerCase().replace(/[^a-z]/g, ''),
  ].filter((code): code is string => !!code);
  return [...new Set(codes)].map(code => `${DEADLOCK_CARD_BASE}/${code}_card.webp`);
}

/** Outline colours of a match: win, loss and unknown result. */
export const DEADLOCK_WIN_COLOR = '#5CE1E6';
export const DEADLOCK_LOSS_COLOR = '#FF5A36';

/** Hero lists are refetched at most this often while a hero still has no name or image. */
export const HERO_LIST_RETRY_MS = 6 * 60 * 60_000;

function toNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/** Matches from `/players/{id}/match-history`, oldest first. Entries without a match id or start time are skipped. */
export function parseMatchHistory(json: unknown): DeadlockMatch[] {
  if (!Array.isArray(json)) return [];
  const matches: DeadlockMatch[] = [];
  for (const item of json) {
    if (item == null || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const matchId = toNumber(row.match_id);
    const startSeconds = toNumber(row.start_time);
    if (matchId == null || startSeconds == null) continue;
    const durationSeconds = Math.max(0, toNumber(row.match_duration_s) ?? 0);
    const start = startSeconds * 1000;
    matches.push({
      matchId,
      start,
      end: start + durationSeconds * 1000,
      heroId: toNumber(row.hero_id) ?? 0,
      mode: getMatchMode(row.game_mode, row.match_mode),
      won: getMatchWon(row),
      kills: toNumber(row.player_kills) ?? 0,
      deaths: toNumber(row.player_deaths) ?? 0,
      assists: toNumber(row.player_assists) ?? 0,
    });
  }
  return matches.sort((a, b) => a.start - b.start);
}

/** Matches whose ids were not seen on an earlier sync. */
export function getNewMatches(matches: DeadlockMatch[], seenIds: number[]): DeadlockMatch[] {
  const seen = new Set(seenIds);
  return matches.filter(match => !seen.has(match.matchId));
}

/** Each found match with what the sync did with it: `justLogged` = the matches just turned into logs. */
export function getSyncedMatches(
  matches: DeadlockMatch[],
  justLogged: DeadlockMatch[],
  hasBehavior: boolean,
): SyncedDeadlockMatch[] {
  const added = new Set(justLogged.map(match => match.matchId));
  return matches.map(match => ({
    ...match,
    status: added.has(match.matchId) ? 'new' : hasBehavior ? 'logged' : 'skipped',
  }));
}

export const MAX_LISTED_SYNCED_MATCHES = 20;

/** The latest sync's matches on top of the earlier list: earlier ones keep showing as logged (or not logged), newest 20. */
export function mergeSyncedMatches(
  previous: SyncedDeadlockMatch[],
  latest: SyncedDeadlockMatch[],
): SyncedDeadlockMatch[] {
  const latestIds = new Set(latest.map(match => match.matchId));
  const earlier = previous
    .filter(match => !latestIds.has(match.matchId))
    .map<SyncedDeadlockMatch>(match => ({ ...match, status: match.status === 'new' ? 'logged' : match.status }));
  return [...earlier, ...latest].sort((a, b) => a.start - b.start).slice(-MAX_LISTED_SYNCED_MATCHES);
}

/** Seen ids plus `matches`, newest kept when over the cap. */
export function addSeenMatchIds(seenIds: number[], matches: DeadlockMatch[], max = MAX_SEEN_MATCH_IDS): number[] {
  return addSeenIds(
    seenIds,
    matches.map(match => match.matchId),
    max,
  );
}

/** Seen ids plus `ids`, newest kept when over the cap. */
export function addSeenIds(seenIds: number[], ids: number[], max = MAX_SEEN_MATCH_IDS): number[] {
  const seen = new Set(seenIds);
  return [...seenIds, ...ids.filter(id => !seen.has(id))].slice(-max);
}

/** Adds a log for each match that has none yet (matched by externalId). Returns the same array when nothing is added. */
export function addMatchLogs(logs: LogEntry[], matches: DeadlockMatch[], createId: () => string): LogEntry[] {
  const known = new Set(logs.map(log => log.externalId));
  const added: LogEntry[] = matches
    .filter(match => !known.has(getMatchExternalId(match.matchId)))
    .map(match => ({
      id: createId(),
      timestamp: match.start,
      endTimestamp: match.end,
      metadata: {},
      source: 'deadlock',
      externalId: getMatchExternalId(match.matchId),
      deadlock: getMatchDetails(match),
    }));
  return added.length > 0 ? [...logs, ...added] : logs;
}

/** Gives logs made before match details were synced their hero, result, mode and KDA. Same array when nothing changes. */
export function fillMatchDetails(logs: LogEntry[], matches: DeadlockMatch[]): LogEntry[] {
  const byExternalId = new Map(matches.map(match => [getMatchExternalId(match.matchId), match]));
  let changed = false;
  const next = logs.map(log => {
    const match = log.externalId ? byExternalId.get(log.externalId) : undefined;
    if (!match || log.deadlock) return log;
    changed = true;
    return { ...log, deadlock: getMatchDetails(match) };
  });
  return changed ? next : logs;
}

export function getLastLogTimestamp(logs: LogEntry[]): number | null {
  return logs.length > 0 ? Math.max(...logs.map(log => getLogEndTimestamp(log))) : null;
}

/** New matches that ended recently enough to remind about, newest last. */
export function getMatchesToRemindAbout(newMatches: DeadlockMatch[], now: number): DeadlockMatch[] {
  return newMatches.filter(match => now - match.end <= MATCH_REMINDER_WINDOW_MS && match.end <= now + 60_000);
}

/** Minutes left until a reminder due `delayMin` after the match ended (0 or less = due now). */
export function getReminderWaitMin(match: DeadlockMatch, delayMin: number, now: number): number {
  return delayMin - (now - match.end) / 60_000;
}
