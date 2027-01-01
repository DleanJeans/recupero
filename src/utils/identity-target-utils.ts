import type { BehaviorEntry, Category, LogEntry, MetadataField } from '../types/behavior';
import type { IdentityVote, IdentityVoter } from '../types/identity';
import { toDateString } from './date-utils';
import { isLogFieldCounted } from './metadata-calculation-utils';
import { roundTo2 } from './number-utils';

/** A field with a daily goal, e.g. Protein of Food: every day that reaches it can vote. */
export interface DailyTarget {
  category: Category;
  field: MetadataField;
  goal: number;
}

export const hasGoal = ({ dailyGoal }: MetadataField) =>
  dailyGoal != null && Number.isFinite(dailyGoal) && dailyGoal > 0;

/** Every field with a daily goal. */
export function getDailyTargets(categories: readonly Category[]): DailyTarget[] {
  return categories.flatMap(category =>
    (category.metadataFields ?? [])
      .filter(field => (field.type ?? 'number') === 'number' && hasGoal(field))
      .map(field => ({ category, field, goal: field.dailyGoal ?? 0 })),
  );
}

export const makeTargetVoter = (categoryId: string, fieldKey: string): IdentityVoter => ({
  behaviorId: `target:${categoryId}/${fieldKey}`,
  mode: 'target',
  target: { categoryId, fieldKey },
});

/** The field a voter counts. Its goal may have been taken away since (see `hasGoal`). */
export function findTarget(
  { target }: IdentityVoter,
  categories: readonly Category[],
): Pick<DailyTarget, 'category' | 'field'> | undefined {
  const category = categories.find(({ id }) => id === target?.categoryId);
  const field = category?.metadataFields?.find(({ key }) => key === target?.fieldKey);
  return category && field && { category, field };
}

export const getTargetName = ({ label }: MetadataField) => `${label} target`;

/** "150g" */
export const formatTargetGoal = ({ dailyGoal = 0, unit }: MetadataField) =>
  `${roundTo2(dailyGoal)}${unit ? `${unit.length > 2 ? ' ' : ''}${unit}` : ''}`;

interface TargetCount {
  logs: LogEntry[][];
  votes: IdentityVote[];
}

/** The last counts of each target: log lists are never changed in place, so the same lists give the same votes. */
const countCache = new Map<string, TargetCount[]>();

/** One vote for each day whose logs add up to the field's daily goal, at the log that reached it. Days count against
 *  the goal as it is now. */
export function getTargetVotes(
  voter: IdentityVoter,
  behaviors: readonly BehaviorEntry[],
  categories: readonly Category[],
  dayCutoffHour: number,
): IdentityVote[] {
  const found = findTarget(voter, categories);
  if (!found || !hasGoal(found.field)) return [];
  const { category, field } = found;
  const goal = field.dailyGoal ?? 0;
  const members = behaviors.filter(({ categoryId }) => categoryId === category.id);
  const logs = members.map(behavior => behavior.logs);
  const cacheKey = [voter.behaviorId, goal, field.calculation, dayCutoffHour].join('|');
  const cached = countCache.get(cacheKey) ?? [];
  const known = cached.find(item => item.logs.length === logs.length && item.logs.every((list, i) => list === logs[i]));
  if (known) return known.votes;

  const days = new Map<string, { behaviorId: string; log: LogEntry; value: number }[]>();
  for (const behavior of members) {
    for (const log of behavior.logs) {
      const value = log.metadata?.[field.key];
      if (typeof value !== 'number' || !Number.isFinite(value)) continue;
      // The same logs as the day's bar: an ingredient's numbers are in the meal
      if (log.batchBehaviorId || !isLogFieldCounted(log, field)) continue;
      const date = toDateString(new Date(log.timestamp), dayCutoffHour);
      const entry = { behaviorId: behavior.id, log, value };
      const day = days.get(date);
      if (day) day.push(entry);
      else days.set(date, [entry]);
    }
  }
  const votes: IdentityVote[] = [];
  for (const [date, entries] of days) {
    if (roundTo2(entries.reduce((sum, { value }) => sum + value, 0)) < goal) continue;
    let total = 0;
    const reached = entries
      .sort((a, b) => a.log.timestamp - b.log.timestamp)
      .find(({ value }) => roundTo2((total += value)) >= goal);
    if (!reached) continue;
    votes.push({
      id: `${voter.behaviorId}:${date}`,
      behaviorId: voter.behaviorId,
      timestamp: reached.log.timestamp,
      reachedBy: { behaviorId: reached.behaviorId, logId: reached.log.id },
    });
  }
  // Two counts: a new log is compared with the lists from before it
  countCache.set(cacheKey, [...cached.slice(-1), { logs, votes }]);
  return votes;
}
