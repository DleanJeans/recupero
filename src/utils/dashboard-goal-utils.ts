import type { WeeklyGoalSummary } from './weekly-goal-utils';

/** How a dashboard widget remembers which daily goal it shows. */
export function getGoalKey(goal: Pick<WeeklyGoalSummary, 'categoryId' | 'fieldKey'>): string {
  return `${goal.categoryId}:${goal.fieldKey}`;
}
