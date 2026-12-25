import { useMemo } from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import { useNeedsStore } from '../store/needs-store';
import { usePeopleStore } from '../store/people-store';
import { useSettingsStore } from '../store/settings-store';
import { useSunlightStore } from '../store/sunlight-store';
import { getAdenosineSleeps } from '../utils/adenosine-utils';
import { addDaysToDateString, getDayStartTimestamp, MS_PER_DAY } from '../utils/date-utils';
import { FACTOR_DAYS, getDayFlags, getMoodFactors, getSleepHoursByDate, type MoodFactor } from '../utils/mood-utils';
import { mergeSleeps } from '../utils/wake-bonus-utils';
import type { MoodData } from './use-mood-data';

export interface MoodFactorsState {
  factors: MoodFactor[];
  /** Hours asleep by the day you woke up. */
  sleepHours: Map<string, number>;
}

/** What the better and worse days of the last FACTOR_DAYS had: behaviours, sleep, sunlight and people. */
export function useMoodFactors({ days, dayCutoffHour, today }: MoodData): MoodFactorsState {
  const behaviors = useBehaviorStore(state => state.behaviors);
  const hidePrivate = useSettingsStore(state => state.hidePrivate);
  const energy = useNeedsStore(state => state.needs.energy);
  const contacts = usePeopleStore(state => state.contacts);
  const sunMinutes = useSunlightStore(state => state.dailyMinutes);
  const sunGoalMinutes = useSunlightStore(state => state.goalMinutes);

  const { flags, sleepHours } = useMemo(() => {
    const from = addDaysToDateString(today, -FACTOR_DAYS);
    const since = getDayStartTimestamp(from, dayCutoffHour) - MS_PER_DAY;
    const sleeps = getAdenosineSleeps(behaviors, energy, since, true);
    const hours = getSleepHoursByDate(mergeSleeps(sleeps), dayCutoffHour);
    return {
      sleepHours: hours,
      flags: getDayFlags({
        behaviors: hidePrivate ? behaviors.filter(behavior => !behavior.private) : behaviors,
        skipBehaviorIds: new Set(sleeps.map(sleep => sleep.behaviorId)),
        sleepHours: hours,
        sunMinutes,
        sunGoalMinutes,
        contacts,
        dayCutoffHour,
        from,
      }),
    };
  }, [behaviors, hidePrivate, energy, contacts, sunMinutes, sunGoalMinutes, dayCutoffHour, today]);

  const factors = useMemo(() => getMoodFactors(days, flags, today), [days, flags, today]);
  return { factors, sleepHours };
}
