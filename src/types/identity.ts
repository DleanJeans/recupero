/**
 * What one behaviour gives an identity:
 * - log: every log is a vote
 * - day: the first log of a day is a vote, the rest of that day adds nothing
 * - urge: every craving for it that was ridden out is a vote, its logs are not
 * - target: every day that reaches a daily target is a vote
 */
export type VoteMode = 'log' | 'day' | 'urge' | 'target';

/** What the Identity screens measure: the last 7, 30 or 365 days, or everything. */
export type IdentityPeriod = 'week' | 'month' | 'year' | 'all';

export interface IdentityVoter {
  behaviorId: string;
  mode: VoteMode;
  /** Set when a whole category votes, by `log` or `day`. `behaviorId` is then the category voter's own id (see
   *  makeCategoryVoter). */
  categoryId?: string;
  /** Mode `target`: each day this field's total reaches its daily goal votes. `behaviorId` is then the target's own id
   *  (see makeTargetVoter), which no behaviour has. */
  target?: { categoryId: string; fieldKey: string };
  /** Only logs at least this long vote, e.g. 420 for nights of 7 hours. Undefined = any length. Not used by `urge`. */
  minMinutes?: number;
}

/** "I'm someone who …": a bar that fills with votes, one per log of the behaviours that prove it. */
export interface Identity {
  id: string;
  /** Any icon value, drawn with AppIcon. */
  icon: string;
  /** What comes after "I'm someone", e.g. "who takes care of my body". */
  text: string;
  color: string;
  voters: IdentityVoter[];
  createdAt: number;
}

export type IdentityInput = Omit<Identity, 'id' | 'createdAt'>;

export type IdentityView = 'tubes' | 'cards';

/** One log (or ridden-out urge) that counts for an identity. */
export interface IdentityVote {
  /** The log's or the craving's id. */
  id: string;
  behaviorId: string;
  timestamp: number;
  /** The category voter it came from. Undefined = the behaviour or target votes itself. */
  voterId?: string;
  /** Set when the vote is a ridden-out urge instead of a log. */
  urge?: true;
  /** A day's target voted: the log that reached it. `behaviorId` is then the target's id. */
  reachedBy?: { behaviorId: string; logId: string };
}
