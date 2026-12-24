import * as Location from 'expo-location';
import { useSunlightStore } from '../store/sunlight-store';
import { checkSunlightPlaceNow } from './sunlight-sync';
import { SUNLIGHT_PIN_MAX_MS } from './sunlight-utils';

/** How long the pause taken at the tap lasts if the app dies before the location comes back. */
export const PIN_LOOKUP_PAUSE_MS = 5 * 60_000;

/**
 * "Pause here": counting stops at the tap, then the location is read to drop the pin. If you turn out to be
 * at a saved place (returns its id) or the location can't be read (throws), that first pause is ended again.
 * A pause you resumed or changed while waiting is left as you set it.
 */
export async function pauseSunlightHere(): Promise<string | undefined> {
  const until = Date.now() + PIN_LOOKUP_PAUSE_MS;
  useSunlightStore.getState().pauseUntil(until);
  const stillWaiting = () => useSunlightStore.getState().pause?.until === until;
  const end = () => {
    if (stillWaiting()) useSunlightStore.getState().resumeSunlight();
  };
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') throw new Error('no location permission');
    // Fresh check first: if this is really a saved place, no pause is needed (counting stops there by itself).
    const placeId = await checkSunlightPlaceNow();
    if (placeId) {
      end();
      return placeId;
    }
    const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    if (stillWaiting())
      useSunlightStore
        .getState()
        .pauseUntil(Date.now() + SUNLIGHT_PIN_MAX_MS, { lat: coords.latitude, lng: coords.longitude });
    return undefined;
  } catch (error) {
    end();
    throw error;
  }
}
