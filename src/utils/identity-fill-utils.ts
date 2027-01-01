import type { BehaviorEntry, Category } from '../types/behavior';
import type { CravingLog } from '../types/craving';
import type { Identity, IdentityVoter } from '../types/identity';
import { toDateString } from './date-utils';
import {
  canLogVote,
  countVotesOnDay,
  getIdentityVotes,
  getVoteProgress,
  getVotingBehaviors,
  type IdentityStats,
} from './identity-utils';

/** More new votes than this at once is an import or a big sync, not something just done. */
export const MAX_FILL_VOTES = 25;
/** The behaviour's icon on its way into the bar, and the bar filling after it. */
export const IDENTITY_FLY_MS = 720;
export const IDENTITY_FILL_MS = 700;
/** A rank up stays longer, for the new rank and the confetti. */
export const IDENTITY_RANK_HOLD_MS = 2600;
/** Rows on the card; the newest wins. */
export const MAX_FILL_ROWS = 3;

/** An identity's bar going from `from` to `to` votes. Equal when the log was made but its day had already voted. */
export interface IdentityFill {
  identityId: string;
  /** The behaviour logged last, whose icon flies into the bar. */
  behaviorId?: string;
  from: number;
  to: number;
  todayFrom: number;
  todayTo: number;
}

export interface VoteSource {
  behaviors: BehaviorEntry[];
  cravings: CravingLog[];
}

/** Ids of logs made by hand, newest state only where the list changed. */
const madeByHand = (behavior: BehaviorEntry, before: BehaviorEntry | undefined, voter: IdentityVoter) => {
  if (!before || before.logs === behavior.logs || behavior.logs.length <= before.logs.length) return false;
  const known = new Set(before.logs.map(log => log.id));
  return behavior.logs.some(log => !known.has(log.id) && !log.source && canLogVote(log, voter));
};

/** Bars that a change to the logs or cravings filled. A deleted or moved log fills nothing. */
export function getIdentityFills(
  identities: readonly Identity[],
  previous: VoteSource,
  current: VoteSource,
  now: number,
  dayCutoffHour: number,
  categories: readonly Category[] = [],
): IdentityFill[] {
  const today = toDateString(new Date(now), dayCutoffHour);
  const fills: IdentityFill[] = [];
  for (const { id, voters } of identities) {
    const before = getIdentityVotes(voters, previous.behaviors, previous.cravings, dayCutoffHour, categories, now);
    const after = getIdentityVotes(voters, current.behaviors, current.cravings, dayCutoffHour, categories, now);
    const gained = after.length - before.length;
    if (gained < 0 || gained > MAX_FILL_VOTES) continue;
    const known = new Set(before.map(vote => vote.id));
    const newest = after.find(vote => !known.has(vote.id));
    const source =
      gained > 0
        ? (newest?.reachedBy ?? newest)?.behaviorId
        : voters
            .filter(({ mode }) => mode === 'day')
            .flatMap(voter =>
              getVotingBehaviors(voter, voters, current.behaviors).filter(behavior =>
                madeByHand(
                  behavior,
                  previous.behaviors.find(item => item.id === behavior.id),
                  voter,
                ),
              ),
            )[0]?.id;
    if (gained === 0 && !source) continue;
    fills.push({
      identityId: id,
      behaviorId: source,
      from: before.length,
      to: after.length,
      todayFrom: countVotesOnDay(before, today, dayCutoffHour),
      todayTo: countVotesOnDay(after, today, dayCutoffHour),
    });
  }
  return fills;
}

/** Adds new fills to the waiting ones: the same bar goes from the earliest start to the latest end. */
export function mergeIdentityFills(waiting: readonly IdentityFill[], added: readonly IdentityFill[]): IdentityFill[] {
  const byId = new Map(waiting.map(fill => [fill.identityId, fill]));
  for (const fill of added) {
    const first = byId.get(fill.identityId);
    byId.delete(fill.identityId);
    byId.set(fill.identityId, first ? { ...fill, from: first.from, todayFrom: first.todayFrom } : fill);
  }
  return [...byId.values()].filter(fill => fill.to >= fill.from).slice(-MAX_FILL_ROWS);
}

/** Where the bar stops. On a rank up it ends full, so the card never shows an empty bar right after a vote. */
export function getFillFrames(fill: IdentityFill): {
  start: IdentityStats;
  end: IdentityStats;
  ranksUp: boolean;
  level: number;
} {
  const start = { ...getVoteProgress(fill.from), count: fill.from, today: fill.todayFrom };
  const reached = getVoteProgress(fill.to);
  const ranksUp = reached.level > start.level;
  const end = ranksUp
    ? { ...start, at: start.of, count: fill.to, today: Math.min(start.of, fill.todayTo) }
    : { ...reached, count: fill.to, today: fill.todayTo };
  return { start, end, ranksUp, level: reached.level };
}
