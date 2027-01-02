import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { isSidebarRoute } from '../data/sidebar-screens';
import { useScreenUseStore } from '../store/screen-use-store';
import { createVisitTracker } from '../utils/screen-use-tracker';

/** Counts visits to screens opened from the sidebar; App tells it about sidebar taps and route changes. */
export function useScreenUseTracking() {
  const [tracker] = useState(() =>
    createVisitTracker(
      {
        onOpen: (screenId, at) => useScreenUseStore.getState().recordOpen(screenId, at),
        onTime: (screenId, since, ms) => useScreenUseStore.getState().recordTime(screenId, since, ms),
      },
      isSidebarRoute,
    ),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') tracker.resume();
      else if (state === 'background') tracker.pause();
    });
    return () => subscription.remove();
  }, [tracker]);

  return tracker;
}
