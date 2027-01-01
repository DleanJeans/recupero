import { useEffect, useState } from 'react';
import { useSettingsStore } from '../store/settings-store';
import { toDateString } from '../utils/date-utils';

const CHECK_MS = 60_000;

/** Today's date by the day cut-off, moving on by itself when the day does. */
export function useTodayStr(): string {
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const [, setDay] = useState('');
  useEffect(() => {
    const id = setInterval(() => setDay(toDateString(new Date(), dayCutoffHour)), CHECK_MS);
    return () => clearInterval(id);
  }, [dayCutoffHour]);
  return toDateString(new Date(), dayCutoffHour);
}
