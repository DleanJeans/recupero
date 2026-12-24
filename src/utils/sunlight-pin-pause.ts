import * as Location from 'expo-location';
import { useSunlightStore } from '../store/sunlight-store';
import { checkSunlightPlaceNow } from './sunlight-sync';
import { getActivePause, getDefaultPauseUntil, SUNLIGHT_PIN_MAX_MS } from './sunlight-utils';

/**
 * Tapping Pause stops counting right away, before you pick how it ends. Until you pick, it runs to the time
 * "Pause until" starts on. A pause already running is left as it is.
 */
export function startSunlightPause(): void {
  const { pause, pauseUntil } = useSunlightStore.getState();
  const now = Date.now();
  if (!getActivePause(pause, now)) pauseUntil(getDefaultPauseUntil(now));
}

/**
 * "Pause here": counting is stopped while the location is read to drop the pin. If you turn out to be at a
 * saved place (returns its id) the pause is ended; if the location can't be read (throws) it stays.
 * A pause you resumed or changed while waiting is left as you set it.
 */
export async function pauseSunlightHere(): Promise<string | undefined> {
  startSunlightPause();
  const until = useSunlightStore.getState().pause?.until;
  const stillWaiting = () => useSunlightStore.getState().pause?.until === until;

  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') throw new Error('no location permission');
  // Fresh check first: if this is really a saved place, no pause is needed (counting stops there by itself).
  const placeId = await checkSunlightPlaceNow();
  if (placeId) {
    if (stillWaiting()) useSunlightStore.getState().resumeSunlight();
    return placeId;
  }
  const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  if (stillWaiting())
    useSunlightStore
      .getState()
      .pauseUntil(Date.now() + SUNLIGHT_PIN_MAX_MS, { lat: coords.latitude, lng: coords.longitude });
  return undefined;
}
