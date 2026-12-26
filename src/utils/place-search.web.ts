import type { GeoPoint } from './geofence-utils';
import type { PlaceSearchResult } from './place-search';

// The browser has no address search of its own, so web asks OpenStreetMap's free one (Nominatim). Its rules:
// search only when asked (never as you type) and no more than once a second.
const BASE = 'https://nominatim.openstreetmap.org';

interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
}

const shorten = (name: string) => name.split(', ').slice(0, 3).join(', ');

async function ask<T>(path: string): Promise<T> {
  const response = await fetch(`${BASE}/${path}&format=jsonv2`);
  if (!response.ok) throw new Error(`Address search failed (${response.status})`);
  return response.json() as Promise<T>;
}

export async function searchAddresses(query: string): Promise<PlaceSearchResult[]> {
  const results = await ask<NominatimResult[]>(`search?limit=5&q=${encodeURIComponent(query)}`);
  return results.map(result => ({
    lat: Number(result.lat),
    lng: Number(result.lon),
    label: shorten(result.display_name),
  }));
}

export async function addressOfPoint({ lat, lng }: GeoPoint): Promise<string | null> {
  const result = await ask<{ display_name?: string }>(`reverse?lat=${lat}&lon=${lng}`);
  return result.display_name ? shorten(result.display_name) : null;
}
