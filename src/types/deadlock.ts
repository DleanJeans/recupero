/** One finished Deadlock match from the community Deadlock API (api.deadlock-api.com). */
export interface DeadlockMatch {
  matchId: number;
  /** Start and end of the match, in ms. */
  start: number;
  end: number;
}
