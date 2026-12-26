import * as Location from 'expo-location';
import type { GeoPoint } from './geofence-utils';
import { reverseGeocodePoint } from './location-utils';

export interface PlaceSearchResult extends GeoPoint {
  label: string;
}

/** Addresses matching the text, from the phone's own search. */
export async function searchAddresses(query: string): Promise<PlaceSearchResult[]> {
  const found = (await Location.geocodeAsync(query)).slice(0, 3);
  return Promise.all(
    found.map(async ({ latitude, longitude }) => {
      const point = { lat: latitude, lng: longitude };
      const label = await reverseGeocodePoint(point).catch(() => null);
      return { ...point, label: label || query };
    }),
  );
}

export async function addressOfPoint(point: GeoPoint): Promise<string | null> {
  return reverseGeocodePoint(point);
}
