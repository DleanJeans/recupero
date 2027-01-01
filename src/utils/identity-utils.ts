import type { BehaviorEntry, Category, LogEntry } from '../types/behavior';
import type { CravingLog } from '../types/craving';
import type { Identity, IdentityVote, IdentityVoter, VoteMode } from '../types/identity';
import { addDaysToDateString, getDayStartTimestamp, toDateString } from './date-utils';
import { getTargetVotes } from './identity-target-utils';
import { getLogDurationMs } from './log-utils';
import { getWakeIndexVersion } from './wake-bonus-utils';
import { getDecayedLogs } from './xp-utils';

export const IDENTITY_COLORS = ['#4ade80', '#60a5fa', '#b388ff', '#f472b6', '#fb923c', '#fbbf24', '#2dd4bf'];
export const DEFAULT_IDENTITY_ICON = '🧭';
const IDENTITY_PREFIX = "I'm someone";
/** Ways to start the sentence, offered while it is empty. */
export const IDENTITY_STARTERS = ['takes care of', 'finishes', 'people can count on'];

/** An identity's sentence as its label, "I'm someone who", and the words after it. Its text has the "who": one that
 *  reads on in another way, like "whose word counts", is under "I'm someone". */
export function splitIdentityText(text: string): { prefix: string; rest: string } {
  const who = text.match(/^who(?:\s|$)/i);
  if (!who && text !== '') return { prefix: IDENTITY_PREFIX, rest: text };
  return { prefix: `${IDENTITY_PREFIX} who`, rest: text.slice(who?.[0].length ?? 0) };
}

/** The text with other words after its label, e.g. while they are typed. */
export function replaceIdentityRest(text: string, rest: string): string {
  if (rest === '') return '';
  return splitIdentityText(text).prefix === IDENTITY_PREFIX ? rest : `who ${rest}`;
}

/** The text after "I'm someone", tidied: a full sentence typed in the field doesn't say "I'm someone who" twice. */
export function cleanIdentityText(text: string): string {
  return text
    .trim()
    .replace(/^(?:who\s+)?i['’]?m someone\b\s*/i, '')
    .replace(/\s+/g, ' ')
    .replace(/^who (?=who(?:se|m)?\b)/i, '')
    .replace(/^who$/i, '');
}

/** Votes it takes to get from each rank to the next: 10 from F to E, 100 from SSS to SSS+. */
const VOTES_PER_RANK = [10, 15, 20, 30, 40, 50, 60, 75, 100];
/** Past SSS+ every 100 votes add another plus. */
const VOTES_PER_PLUS = 100;

export interface VoteProgress {
  /** Rank level as in rank-utils: 0 = F. */
  level: number;
  /** Votes since that rank was reached. */
  at: number;
  /** Votes from that rank to the next. */
  of: number;
}

export interface IdentityStats extends VoteProgress {
  count: number;
  today: number;
}

const votesToNext = (level: number) => VOTES_PER_RANK[level] ?? VOTES_PER_PLUS;

/** Rank and bar for a number of votes. */
export function getVoteProgress(count: number): VoteProgress {
  let level = 0;
  let at = Math.max(0, count);
  while (at >= votesToNext(level)) at -= votesToNext(level++);
  return { level, at, of: votesToNext(level) };
}

/** Shares (0..1) of the bar: all of it that is full, and the brighter end that today's votes filled. */
export function getVoteBar({ at, of, today }: Pick<IdentityStats, 'at' | 'of' | 'today'>) {
  return { fill: at / of, today: Math.min(today, at) / of };
}

export const LOG_VOTE_MODES: ReadonlyArray<{ value: VoteMode; label: string }> = [
  { value: 'log', label: 'Each log' },
  { value: 'day', label: '1 a day' },
];

/** Start of a category voter's id, in place of a behaviour's. */
export const CATEGORY_VOTER = 'category:';

/** What of a behaviour counts. */
export type VoteRule = Omit<IdentityVoter, 'behaviorId'>;

/** Logs made for an ingredient belong to the meal's log, which votes for itself. */
const canVote = (log: LogEntry) => log.batchBehaviorId == null;

/** How long a log lasted in minutes: a night counts the time asleep, when a wearable knows it. */
export const getVotingMinutes = (log: LogEntry) => log.sleep?.asleepMinutes ?? getLogDurationMs(log) / 60_000;

/** Whether a log is long enough to vote. */
const isLongEnough = (log: LogEntry, minMinutes = 0) => minMinutes <= 0 || getVotingMinutes(log) >= minMinutes;

/** Whether a behaviour's logs have a length, so a shortest one can be asked for. */
export const hasTimedLogs = ({ logs }: Pick<BehaviorEntry, 'logs'>) => logs.some(log => getVotingMinutes(log) > 0);

function firstOfEachDay<T extends { timestamp: number }>(items: readonly T[], dayCutoffHour: number): T[] {
  const firstOfDay = new Map<string, T>();
  for (const item of items) {
    const day = toDateString(new Date(item.timestamp), dayCutoffHour);
    const first = firstOfDay.get(day);
    if (!first || item.timestamp < first.timestamp) firstOfDay.set(day, item);
  }
  return [...firstOfDay.values()];
}

/** Decay goes by days or hours, so votes worked out this recently still hold. */
export const VOTE_DECAY_CHECK_MS = 5 * 60_000;

/** Everything that decides which logs have decayed. Empty for a behaviour without decay. */
function getDecayKey({ xpEnabled, xpDecay }: BehaviorEntry, dayCutoffHour: number, now: number): string {
  if (!xpEnabled || !xpDecay) return '';
  return [JSON.stringify(xpDecay), dayCutoffHour, getWakeIndexVersion(), Math.floor(now / VOTE_DECAY_CHECK_MS)].join(
    '|',
  );
}

/** Votes by log list: log lists are never changed in place, so a list only has to be gone through once. */
const voteCache = new WeakMap<LogEntry[], Map<string, IdentityVote[]>>();
/** Kept for one list: enough for every rule, while old decay checks are dropped. */
const MAX_CACHED_RULES = 24;

/** Logs that lost their XP to decay no longer vote. */
function getLogVotes(
  behavior: BehaviorEntry,
  { mode, minMinutes }: VoteRule,
  dayCutoffHour: number,
  now: number,
): IdentityVote[] {
  const { id, logs } = behavior;
  const decayKey = getDecayKey(behavior, dayCutoffHour, now);
  const perDay = mode === 'day';
  const key = `${perDay ? `day${dayCutoffHour}` : 'log'}-${minMinutes ?? 0}-${decayKey}`;
  let cached = voteCache.get(logs);
  if (!cached) voteCache.set(logs, (cached = new Map()));
  const known = cached.get(key);
  if (known) return known;
  const decayed = new Set(decayKey ? getDecayedLogs(behavior, now, dayCutoffHour).map(log => log.id) : []);
  const counted = logs.filter(log => canVote(log) && isLongEnough(log, minMinutes) && !decayed.has(log.id));
  const votes = (perDay ? firstOfEachDay(counted, dayCutoffHour) : counted).map(log => ({
    id: log.id,
    behaviorId: id,
    timestamp: log.timestamp,
  }));
  if (cached.size >= MAX_CACHED_RULES) cached.clear();
  cached.set(key, votes);
  return votes;
}

/** Cravings ridden out, with or without doing something else instead. */
const isRiddenOut = (craving: CravingLog) => craving.outcome === 'resisted' || craving.outcome === 'redirected';

/** What one behaviour gives by a voter's rule. Old logs count too, until they decay. */
export function getVoterVotes(
  behavior: BehaviorEntry,
  rule: VoteRule,
  cravings: readonly CravingLog[],
  dayCutoffHour: number,
  now = Date.now(),
): IdentityVote[] {
  if (rule.mode !== 'urge') return getLogVotes(behavior, rule, dayCutoffHour, now);
  return cravings
    .filter(craving => craving.behaviorId === behavior.id && isRiddenOut(craving))
    .map(craving => ({
      id: craving.id,
      behaviorId: behavior.id,
      timestamp: craving.endedAt ?? craving.startedAt,
      urge: true,
    }));
}

/** The entry for a whole category. An app or site tracked by itself in it makes many logs a day. */
export function makeCategoryVoter(categoryId: string, behaviors: readonly BehaviorEntry[]): IdentityVoter {
  const voter: IdentityVoter = { behaviorId: `${CATEGORY_VOTER}${categoryId}`, categoryId, mode: 'log' };
  const members = getVotingBehaviors(voter, [], behaviors);
  return members.some(behavior => getDefaultVoteMode(behavior) === 'day') ? { ...voter, mode: 'day' } : voter;
}

/** Whether a category's voter speaks for a behaviour: not for one to avoid, or one that votes by its own rule. */
const isInCategoryVoter = (behavior: BehaviorEntry, voter: IdentityVoter, voters: readonly IdentityVoter[]) =>
  voter.categoryId != null &&
  behavior.categoryId === voter.categoryId &&
  behavior.type !== 'undesirable' &&
  voters.every(({ behaviorId }) => behaviorId !== behavior.id);

/** The behaviours a voter counts: one, or those of its category. */
export function getVotingBehaviors(
  voter: IdentityVoter,
  voters: readonly IdentityVoter[],
  behaviors: readonly BehaviorEntry[],
): BehaviorEntry[] {
  return behaviors.filter(behavior =>
    voter.categoryId ? isInCategoryVoter(behavior, voter, voters) : behavior.id === voter.behaviorId,
  );
}

/** What the behaviours of a category give together: with "1 a day", the first log of any of them. */
export function getCategoryVotes(
  voter: IdentityVoter,
  members: readonly BehaviorEntry[],
  dayCutoffHour: number,
  now = Date.now(),
): IdentityVote[] {
  const votes = members.flatMap(behavior => getLogVotes(behavior, voter, dayCutoffHour, now));
  const counted = voter.mode === 'day' ? firstOfEachDay(votes, dayCutoffHour) : votes;
  return counted.map(vote => ({ ...vote, voterId: voter.behaviorId }));
}

/** Every vote for an identity, newest first. */
export function getIdentityVotes(
  voters: readonly IdentityVoter[],
  behaviors: readonly BehaviorEntry[],
  cravings: readonly CravingLog[],
  dayCutoffHour: number,
  categories: readonly Category[],
  now = Date.now(),
): IdentityVote[] {
  return voters
    .flatMap(voter => {
      if (voter.mode === 'target') return getTargetVotes(voter, behaviors, categories, dayCutoffHour);
      const found = getVotingBehaviors(voter, voters, behaviors);
      if (voter.categoryId) return getCategoryVotes(voter, found, dayCutoffHour, now);
      return found.flatMap(behavior => getVoterVotes(behavior, voter, cravings, dayCutoffHour, now));
    })
    .sort((a, b) => b.timestamp - a.timestamp);
}

/** How many of the votes fall on a day. */
export function countVotesOnDay(votes: readonly IdentityVote[], dateStr: string, dayCutoffHour: number): number {
  const start = getDayStartTimestamp(dateStr, dayCutoffHour);
  const end = getDayStartTimestamp(addDaysToDateString(dateStr, 1), dayCutoffHour);
  return votes.filter(vote => vote.timestamp >= start && vote.timestamp < end).length;
}

export function getIdentityStats(
  votes: readonly IdentityVote[],
  todayStr: string,
  dayCutoffHour: number,
): IdentityStats {
  return {
    ...getVoteProgress(votes.length),
    count: votes.length,
    today: countVotesOnDay(votes, todayStr, dayCutoffHour),
  };
}

export interface VoteDay {
  title: string;
  data: IdentityVote[];
}

/** Votes (newest first) by day; `title` is the date. */
export interface VoteStack {
  /** The newest of them. */
  vote: IdentityVote;
  times: number;
}

/** A day's votes with the ones a behaviour gave more than once in one, placed where its newest was. */
export function stackVotes(votes: readonly IdentityVote[]): VoteStack[] {
  const stacks = new Map<string, VoteStack>();
  for (const vote of votes) {
    const key = `${vote.behaviorId}|${vote.urge ?? false}`;
    const stack = stacks.get(key);
    if (stack) stack.times += 1;
    else stacks.set(key, { vote, times: 1 });
  }
  return [...stacks.values()];
}

export function groupVotesByDay(votes: readonly IdentityVote[], dayCutoffHour: number): VoteDay[] {
  const days: VoteDay[] = [];
  for (const vote of votes) {
    const title = toDateString(new Date(vote.timestamp), dayCutoffHour);
    const last = days.at(-1);
    if (last?.title === title) last.data.push(vote);
    else days.push({ title, data: [vote] });
  }
  return days;
}

/** How a behaviour starts out counting: an app or site tracked by itself makes many logs a day, and a bad habit votes
 *  by being resisted. */
export function getDefaultVoteMode(behavior: BehaviorEntry): VoteMode {
  if (behavior.type === 'undesirable') return 'urge';
  return behavior.autoTrackApp || behavior.autoTrackMacApp || behavior.autoTrackSite || behavior.autoLogPlaces
    ? 'day'
    : 'log';
}

export function getVoterName(behavior: BehaviorEntry, hidePrivate: boolean): string {
  return hidePrivate && behavior.private ? 'Private' : behavior.name;
}

/** The behaviour as if its logs never decayed, to tell how many votes decay took. */
export const withoutDecay = (behavior: BehaviorEntry): BehaviorEntry => ({ ...behavior, xpDecay: undefined });

/** "12 votes · 5 decayed" */
export const formatVotesLeft = (left: number, all: number) =>
  `${formatVotes(left)}${all > left ? ` · ${all - left} decayed` : ''}`;

export const formatVotes = (count: number) => `${count} ${count === 1 ? 'vote' : 'votes'}`;
export const formatTodayVotes = (today: number) => (today > 0 ? `+${today} today` : 'None yet today');

/** The voter that a behaviour's logs count for: itself or its category. None when only its resisted urges count. */
function findLogVoter(voters: readonly IdentityVoter[], behavior: BehaviorEntry): IdentityVoter | undefined {
  const voter = voters.find(item => getVotingBehaviors(item, voters, [behavior]).length > 0);
  return voter?.mode === 'urge' ? undefined : voter;
}

/** "3 votes today" under a behaviour, or "Voted today" where only the first log counts. Another day leaves "today" out. */
export function formatBehaviorVotes(
  identities: readonly Identity[],
  behavior: BehaviorEntry,
  dateStr: string,
  dayCutoffHour: number,
  isToday = true,
  now = Date.now(),
): string {
  let everyLog = 0;
  let any = 0;
  for (const { voters } of identities) {
    const voter = findLogVoter(voters, behavior);
    if (!voter) continue;
    const count = countVotesOnDay(getLogVotes(behavior, voter, dayCutoffHour, now), dateStr, dayCutoffHour);
    any = Math.max(any, count);
    if (voter.mode === 'log') everyLog = Math.max(everyLog, count);
  }
  if (any === 0) return isToday ? 'No vote yet today' : 'No vote';
  return `${everyLog > 0 ? formatVotes(everyLog) : 'Voted'}${isToday ? ' today' : ''}`;
}

/** Whether a log could vote by a rule, had its day not voted yet. */
export const canLogVote = (log: LogEntry, { minMinutes }: VoteRule) => canVote(log) && isLongEnough(log, minMinutes);

/** Identities that a behaviour's logs vote for. Ones that only count its resisted urges are left out. */
export function getIdentitiesOfBehavior(identities: readonly Identity[], behavior: BehaviorEntry): Identity[] {
  return identities.filter(({ voters }) => findLogVoter(voters, behavior) != null);
}
