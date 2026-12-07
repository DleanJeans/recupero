import type { DeadlockMatch } from '../types/deadlock';
import {
  DEADLOCK_API_BASE,
  DEADLOCK_ASSETS_BASE,
  parseHeroImages,
  parseHeroNames,
  parseMatchHistory,
} from './deadlock-utils';

const REQUEST_TIMEOUT_MS = 20_000;

/** The player's recent matches from the community Deadlock API (no key needed). Throws a readable Error. */
export async function fetchDeadlockMatches(accountId: string): Promise<DeadlockMatch[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${DEADLOCK_API_BASE}/players/${accountId}/match-history`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (response.status === 404) throw new Error('Deadlock API has no matches for this account id.');
    if (response.status === 429) throw new Error('Deadlock API is busy, will retry.');
    if (!response.ok) throw new Error(`Deadlock API error ${response.status}.`);
    return parseMatchHistory(await response.json());
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw new Error('Deadlock API timed out.');
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

/** Hero names and portrait images by id from the Deadlock assets API. Throws when the list can't be read. */
export async function fetchDeadlockHeroes(): Promise<{
  names: Record<number, string>;
  images: Record<number, string>;
}> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${DEADLOCK_ASSETS_BASE}/heroes`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Deadlock assets error ${response.status}.`);
    const json: unknown = await response.json();
    const names = parseHeroNames(json);
    if (Object.keys(names).length === 0) throw new Error('Deadlock assets returned no heroes.');
    return { names, images: parseHeroImages(json) };
  } finally {
    clearTimeout(timeout);
  }
}
