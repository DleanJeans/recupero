/** What a sync did with one match: logged just now, already logged earlier, or not logged because no behaviour is chosen. */
export type DeadlockMatchStatus = 'new' | 'logged' | 'skipped';

/** A match the last sync found, with what happened to it. */
export interface SyncedDeadlockMatch extends DeadlockMatch {
  status: DeadlockMatchStatus;
}

/** One finished Deadlock match from the community Deadlock API (api.deadlock-api.com). */
export interface DeadlockMatch {
  matchId: number;
  /** Start and end of the match, in ms. */
  start: number;
  end: number;
}
