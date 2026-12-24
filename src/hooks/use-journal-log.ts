import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useBehaviorStore } from '../store/behavior-store';
import { useJournalStore } from '../store/journal-store';
import { useSettingsStore } from '../store/settings-store';
import { toDateString } from '../utils/date-utils';
import { getJournalPage, JOURNAL_FIRST_STAR_WORDS } from '../utils/journal-utils';

/** How often the log follows the page while writing. Behaviors are a big store, so not on every edit. */
const LOG_EVERY_MS = 60_000;

/** Updates the day's Journaling log from its page. Only for today: a page opened later isn't time spent that day. */
function saveLog(date: string): void {
  if (date !== toDateString(new Date(), useSettingsStore.getState().dayCutoffHour)) return;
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

  const flush = useCallback(() => {
    if (!changed.current) return;
    changed.current = false;
    lastSaved.current = Date.now();
    saveLog(date);
  }, [date]);

  useEffect(() => {
    // Catches up when the app or tab was closed before the last words were logged
    saveLog(date);
    const stopWatching = useJournalStore.subscribe((state, previous) => {
      if (state.pages === previous.pages) return;
      changed.current = true;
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
