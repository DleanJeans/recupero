import { useEffect } from 'react';
import { AppState } from 'react-native';
import { scheduleIdleCallback } from '../utils/idle-callback-utils';
import { saveSunlightDailyTotals } from '../utils/sunlight-daily-totals';

/** At most this often: a finished day only changes when a session on it is edited. */
const EVERY_MS = 60 * 60_000;

/** Keeps each finished day's minutes of sun (the position history only goes back a week), when Recupero opens. */
export function useSunlightDailyTotals(ready: boolean): void {
  useEffect(() => {
    if (!ready) return;
    let lastRun = 0;
    let cancelIdle: (() => void) | undefined;
    const run = () => {
      if (Date.now() - lastRun < EVERY_MS) return;
      lastRun = Date.now();
      cancelIdle = scheduleIdleCallback(() => saveSunlightDailyTotals());
    };
    run();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') run();
    });
    return () => {
      cancelIdle?.();
      subscription.remove();
    };
  }, [ready]);
}
