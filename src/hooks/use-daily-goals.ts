import { useMemo } from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import { useSettingsStore } from '../store/settings-store';
import { toDateString } from '../utils/date-utils';
import { getWeeklyGoalSummaries, type WeeklyGoalSummary } from '../utils/weekly-goal-utils';

/** Every daily goal with its last 7 days, today last. */
export function useDailyGoals(): WeeklyGoalSummary[] {
  const behaviors = useBehaviorStore(state => state.behaviors);
  const categories = useBehaviorStore(state => state.categories);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const today = toDateString(new Date(), dayCutoffHour);
  return useMemo(
    () => getWeeklyGoalSummaries(behaviors, categories, today, today, dayCutoffHour),
    [behaviors, categories, today, dayCutoffHour],
  );
}
