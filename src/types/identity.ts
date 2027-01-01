/**
 * What one behaviour gives an identity:
 * - log: every log is a vote
 * - day: the first log of a day is a vote, the rest of that day adds nothing
 * - urge: every craving for it that was ridden out is a vote, its logs are not
 */
export type VoteMode = 'log' | 'day' | 'urge';

export interface IdentityVoter {
  behaviorId: string;
  mode: VoteMode;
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
  /** Set when the vote is a ridden-out urge instead of a log. */
  urge?: true;
}
