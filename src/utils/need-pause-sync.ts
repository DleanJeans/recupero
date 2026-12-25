import * as Location from 'expo-location';
import { AppState } from 'react-native';
import { useCuesStore } from '../store/cues-store';
import { useNeedsStore } from '../store/needs-store';
import {
  getActiveNeedPause,
  getNeedPauseGeofenceRegions,
  getNeedsResumedByRegion,
  isNeedPauseOver,
} from './need-pause-utils';
import type { ReminderGeofenceRegion } from './reminder-utils';
import { waitForHydration } from './store-hydration';

const getHome = () => useCuesStore.getState().places.find(place => place.isHome);

/** Geofences for the pauses in effect that end by moving. */
export function getActiveNeedPauseRegions(now = Date.now()): ReminderGeofenceRegion[] {
  return getNeedPauseGeofenceRegions(useNeedsStore.getState().needs, getHome(), now);
}

const getNeedsWaitingForHome = () => {
  const { needs } = useNeedsStore.getState();
  return Object.keys(needs).filter(needId => getActiveNeedPause(needs[needId], Date.now())?.home === true);
};

export const hasNeedsWaitingForHome = () => getNeedsWaitingForHome().length > 0;

/** With no Home saved any more, nothing can notice you coming home: resumes the needs that wait for it. */
export function resumeNeedsWithoutHome(): void {
  if (getHome()) return;
  for (const needId of getNeedsWaitingForHome()) useNeedsStore.getState().resumeNeed(needId);
}

/** A geofence event for a paused need's pin or for Home: resumes the needs that were waiting for it. */
export async function handleNeedPauseRegionEvent(identifier: string, direction: 'enter' | 'exit'): Promise<void> {
  await waitForHydration(useNeedsStore);
  // With the app closed this can be a separate background copy; pick up what the other copy saved first.
  if (AppState.currentState !== 'active')
    await Promise.resolve(useNeedsStore.persist.rehydrate()).catch(() => undefined);
  const { needs, resumeNeed } = useNeedsStore.getState();
  for (const needId of getNeedsResumedByRegion(needs, identifier, direction, Date.now())) resumeNeed(needId);
}

/**
 * Checks pauses that end by moving against where the phone is now. Geofences do this with the app closed;
 * this catches the ones Android missed. Only when location is already allowed.
 */
export async function checkNeedPausesHere(): Promise<void> {
  const now = Date.now();
  const { needs, resumeNeed } = useNeedsStore.getState();
  const waiting = Object.keys(needs).filter(needId => {
    const pause = getActiveNeedPause(needs[needId], now);
    return pause?.pin != null || pause?.home === true;
  });
  if (waiting.length === 0) return;
  const { status } = await Location.getForegroundPermissionsAsync();
  if (status !== 'granted') return;
  const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  const point = { lat: coords.latitude, lng: coords.longitude };
  const home = getHome();
  for (const needId of waiting) {
    const pause = getActiveNeedPause(useNeedsStore.getState().needs[needId], now);
    if (pause && isNeedPauseOver(pause, point, coords.accuracy, home)) resumeNeed(needId);
  }
}
