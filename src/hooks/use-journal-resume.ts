import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useSettingsStore } from '../store/settings-store';
import { toDateString } from '../utils/date-utils';
import { getResumedJournalDay } from '../utils/journal-utils';

/** Calls `onNewDay` when the app comes back after a long pause on a later day than the journal was opened. */
export function useJournalResume(openedOn: string, pickedDate: string | undefined, onNewDay: (day: string) => void) {
  const latest = useRef({ openedOn, pickedDate, onNewDay });
  latest.current = { openedOn, pickedDate, onNewDay };

  useEffect(() => {
    let leftAt: number | null = null;
    const subscription = AppState.addEventListener('change', next => {
      if (next !== 'active') {
        leftAt ??= Date.now();
        return;
      }
      if (leftAt === null) return;
      const awayMs = Date.now() - leftAt;
      leftAt = null;
      const { openedOn, pickedDate, onNewDay } = latest.current;
      const today = toDateString(new Date(), useSettingsStore.getState().dayCutoffHour);
      const day = getResumedJournalDay(openedOn, pickedDate, today, awayMs);
      if (day) onNewDay(day);
    });
    return () => subscription.remove();
  }, []);
}
