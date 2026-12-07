import type { DeadlockMatch } from '../types/deadlock';
import { BLITZ_API_BASE, parseBlitzMatch, parseBlitzMatchIds } from './blitz-utils';

const REQUEST_TIMEOUT_MS = 25_000;

async function fetchBlitzJson(path: string): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${BLITZ_API_BASE}${path}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Blitz error ${response.status}.`);
    return await response.json();
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw new Error('Blitz timed out.');
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

/** The player's match ids on Blitz, newest first. */
export async function fetchBlitzMatchIds(accountId: string): Promise<number[]> {
  return parseBlitzMatchIds(await fetchBlitzJson(`/deadlock/match_list/ids/${accountId}`));
}

/** One match from Blitz for this player. Undefined when its JSON can't be read; throws when the request fails. */
export async function fetchBlitzMatch(accountId: string, matchId: number): Promise<DeadlockMatch | undefined> {
  return parseBlitzMatch(await fetchBlitzJson(`/deadlock/match/${matchId}`), accountId, matchId);
}
