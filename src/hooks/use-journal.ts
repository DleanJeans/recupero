import { useMemo } from 'react';
import { useJournalStore } from '../store/journal-store';
import { useSettingsStore } from '../store/settings-store';
import { toDateString } from '../utils/date-utils';
import { getJournalDays, getJournalPage, getJournalStreak } from '../utils/journal-utils';

const WEEK_DAYS = 7;

/** One day's page with the week that ends on it (or on today), the goal and the days in a row. */
export function useJournal(date?: string) {
  const pages = useJournalStore(state => state.pages);
  const goal = useJournalStore(state => state.goal);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  /** The journal hides together with private behaviors. */
  const hidden = useSettingsStore(state => state.hidePrivate);
  const today = toDateString(new Date(), dayCutoffHour);
  const shown = date ?? today;
  const page = useMemo(() => getJournalPage(pages, shown), [pages, shown]);
  const days = useMemo(() => getJournalDays(pages, shown, WEEK_DAYS), [pages, shown]);
  const streak = useMemo(() => getJournalStreak(pages, today), [pages, today]);
  return { pages, page, words: page?.words ?? 0, goal, days, streak, today, hidden };
}
