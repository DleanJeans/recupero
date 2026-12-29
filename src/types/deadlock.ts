/** What a sync did with one match: logged just now, already logged earlier, or not logged because no behaviour is chosen. */
export type DeadlockMatchStatus = 'new' | 'logged' | 'skipped';

/** A match the last sync found, with what happened to it. */
export interface SyncedDeadlockMatch extends DeadlockMatch {
  status: DeadlockMatchStatus;
}

/** Standard = normal match, Street Brawl, Custom = private lobby, Custom (Bot) = co-op vs bots. */
export type DeadlockMode = 'standard' | 'street-brawl' | 'custom' | 'bot';

/** What a match was for the player: hero, result, mode and KDA. `won` is undefined when the API didn't say. */
export interface DeadlockMatchDetails {
  heroId: number;
  mode: DeadlockMode;
  won?: boolean;
  kills: number;
  deaths: number;
  assists: number;
}

/** The Deadlock account as Cloud sync carries it between devices (in the settings store). The newest one wins. */
export interface SyncedDeadlockAccount {
  /** 32-bit account id, '' when it was removed. */
  id: string;
  /** When it was set or removed, in ms. 0 for one saved before it synced. */
  at: number;
}

/** One finished Deadlock match from the community Deadlock API (api.deadlock-api.com). */
export interface DeadlockMatch extends DeadlockMatchDetails {
  matchId: number;
  /** Start and end of the match, in ms. */
  start: number;
  end: number;
}
