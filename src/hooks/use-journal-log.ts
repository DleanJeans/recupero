import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useBehaviorStore } from '../store/behavior-store';
import { useJournalStore } from '../store/journal-store';
import { useSettingsStore } from '../store/settings-store';
import { toDateString } from '../utils/date-utils';
import { getJournalPage, JOURNAL_FIRST_STAR_WORDS, JOURNAL_LONG_PAUSE_MS } from '../utils/journal-utils';

/** How often the log follows the page while writing. Behaviors are a big store, so not on every edit. */
const LOG_EVERY_MS = 60_000;

const isToday = (date: string) => date === toDateString(new Date(), useSettingsStore.getState().dayCutoffHour);

/** Updates the day's Journaling log from its page. */
function saveLog(date: string): void {
  const { pages, goal } = useJournalStore.getState();
  const page = getJournalPage(pages, date);
  if (!page) return;
  useBehaviorStore.getState().saveJournalLog({
    date,
    start: page.startedAt,
    writingMs: page.writingMs,
    words: page.words,
    goal,
    minWords: JOURNAL_FIRST_STAR_WORDS,
  });
}

/** Logs writing on the Journaling behavior: every minute while writing, and when the page is left. Returns "log now". */
export function useJournalLog(date: string): () => void {
  const lastSaved = useRef(0);
  const changed = useRef(false);
  /**
   * The open page is being written on its day: today, or a session that started then and ran past the day cutoff.
   * A page opened later isn't time spent that day, so it gets no log.
   */
  const live = useRef({ date: '', on: false, at: 0 });

  const flush = useCallback(() => {
    if (!changed.current) return;
    changed.current = false;
    lastSaved.current = Date.now();
    if (live.current.date === date && live.current.on) saveLog(date);
  }, [date]);

  useEffect(() => {
    live.current = { date, on: isToday(date), at: Date.now() };
    // Catches up when the app or tab was closed before the last words were logged
    if (live.current.on) saveLog(date);
    const stopWatching = useJournalStore.subscribe((state, previous) => {
      if (state.pages === previous.pages) return;
      changed.current = true;
      // Picked up again long after the day ended, it's a late edit, not the same session
      const now = Date.now();
      if (!isToday(date) && now - live.current.at >= JOURNAL_LONG_PAUSE_MS) live.current.on = false;
      live.current.at = now;
      const hasStar = (pages: typeof state.pages) =>
        (getJournalPage(pages, date)?.words ?? 0) >= JOURNAL_FIRST_STAR_WORDS;
      const newStar = hasStar(state.pages) && !hasStar(previous.pages);
      if (newStar || Date.now() - lastSaved.current >= LOG_EVERY_MS) flush();
    });
    const appState = AppState.addEventListener('change', next => {
      if (next !== 'active') flush();
    });
    return () => {
      flush();
      stopWatching();
      appState.remove();
    };
  }, [date, flush]);

  return flush;
}
