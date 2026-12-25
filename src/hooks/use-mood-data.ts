import { useMemo } from 'react';
import { useCuesStore } from '../store/cues-store';
import { useSettingsStore } from '../store/settings-store';
import type { MoodLevels } from '../types/cue';
import { toDateString } from '../utils/date-utils';
import { getMoodDays, groupMoodCheckIns, type MoodCheckIn, type MoodDay } from '../utils/mood-utils';
import { useMinuteTick } from './use-minute-tick';

export interface MoodData {
  /** Oldest first. */
  checkIns: MoodCheckIn[];
  days: Map<string, MoodDay>;
  levels: MoodLevels;
  dayCutoffHour: number;
  now: number;
  today: string;
}

/** Mood logs as check-ins and days, with the height of each mood. */
export function useMoodData(): MoodData {
  const moodLogs = useCuesStore(state => state.moodLogs);
  const levels = useCuesStore(state => state.moodLevels);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const now = useMinuteTick();
  const today = toDateString(new Date(now), dayCutoffHour);
  const checkIns = useMemo(() => groupMoodCheckIns(moodLogs), [moodLogs]);
  const days = useMemo(() => getMoodDays(checkIns, levels, dayCutoffHour), [checkIns, levels, dayCutoffHour]);
  return { checkIns, days, levels, dayCutoffHour, now, today };
}
