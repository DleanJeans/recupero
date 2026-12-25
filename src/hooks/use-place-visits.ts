import { useEffect } from 'react';
import { AppState } from 'react-native';
import { usePlaceVisitsStore } from '../store/place-visits-store';
import { settlePlaceVisitsNow } from '../utils/place-visit-settle';
import { refreshPlaceVisits } from '../utils/place-visit-sync';

const CHECK_EVERY_MS = 30_000;

/** Logs finished stays at auto-logged places when Recupero opens, and while it stays open. */
export function usePlaceVisits(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    const refresh = () => {
      refreshPlaceVisits().catch(error => console.warn('Place visit check failed', error));
    };
    const settle = () => {
      if (AppState.currentState === 'active') settlePlaceVisitsNow();
    };
    refresh();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    const unsubscribe = usePlaceVisitsStore.subscribe(settle);
    const interval = setInterval(settle, CHECK_EVERY_MS);
    return () => {
      subscription.remove();
      unsubscribe();
      clearInterval(interval);
    };
  }, [ready]);
}
