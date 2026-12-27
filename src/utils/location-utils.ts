import * as Location from 'expo-location';
import { formatAreaName, formatGeocodedAddress, type GeoPoint } from './geofence-utils';

async function readPoint(): Promise<GeoPoint> {
  const lastKnown = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 });
  const position = lastKnown ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
  return { lat: position.coords.latitude, lng: position.coords.longitude };
}

/**
 * Device position without prompting: null unless location permission was already granted. Never requests it: on Android
 * even a request for a granted permission pauses the app for a moment, which hides the keyboard, and a caller that
 * reads the place when the app comes back would then pause it again without end.
 */
export async function getCurrentPointIfPermitted(): Promise<GeoPoint | null> {
  const { status } = await Location.getForegroundPermissionsAsync();
  return status === 'granted' ? readPoint() : null;
}

/** Returns the device's position, or null if unavailable. Asks for foreground location permission if it isn't granted. */
export async function getCurrentPoint(): Promise<GeoPoint | null> {
  const current = await Location.getForegroundPermissionsAsync();
  if (current.status === 'granted') return readPoint();
  const { status } = await Location.requestForegroundPermissionsAsync();
  return status === 'granted' ? readPoint() : null;
}

export async function geocodeAddress(query: string): Promise<GeoPoint | null> {
  const results = await Location.geocodeAsync(query);
  const first = results[0];
  return first ? { lat: first.latitude, lng: first.longitude } : null;
}

export async function reverseGeocodePoint(point: GeoPoint): Promise<string | null> {
  const results = await Location.reverseGeocodeAsync({ latitude: point.lat, longitude: point.lng });
  const first = results[0];
  return first ? formatGeocodedAddress(first) || null : null;
}

/** The street or area at a point, or null when it can't be looked up (offline, or on the web). */
export async function reverseGeocodeArea(point: GeoPoint): Promise<string | null> {
  try {
    const [first] = await Location.reverseGeocodeAsync({ latitude: point.lat, longitude: point.lng });
    return first ? formatAreaName(first) || null : null;
  } catch {
    return null;
  }
}
