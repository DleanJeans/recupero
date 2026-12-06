import type { LogEntry } from '../types/behavior';
import type { DeadlockMatch, SyncedDeadlockMatch } from '../types/deadlock';
import { getLogEndTimestamp } from './log-utils';

export const DEADLOCK_API_BASE = 'https://api.deadlock-api.com/v1';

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
    matches.push({ matchId, start, end: start + durationSeconds * 1000 });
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

/** Seen ids plus `matches`, newest kept when over the cap. */
export function addSeenMatchIds(seenIds: number[], matches: DeadlockMatch[], max = MAX_SEEN_MATCH_IDS): number[] {
  const seen = new Set(seenIds);
  const added = matches.filter(match => !seen.has(match.matchId)).map(match => match.matchId);
  return [...seenIds, ...added].slice(-max);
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
    }));
  return added.length > 0 ? [...logs, ...added] : logs;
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
