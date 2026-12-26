import type { GeoPoint, MapRegion } from './geofence-utils';

const METERS_PER_DEGREE_LAT = 111_320;
/** Never zoom in further than this when fitting several points. */
const MIN_FIT_SPAN_M = 300;
/** Room around the outermost points, for pins and their names. */
const FIT_PADDING = 1.5;

/** The region showing `spanM` metres from top to bottom around a point. */
export function regionForSpan(point: GeoPoint, spanM: number): MapRegion {
  const latitudeDelta = spanM / METERS_PER_DEGREE_LAT;
  const cosLat = Math.max(0.01, Math.cos((point.lat * Math.PI) / 180));
  // The map widens whichever side is short, so asking for half as much sideways never zooms out further
  return { latitude: point.lat, longitude: point.lng, latitudeDelta, longitudeDelta: latitudeDelta / cosLat / 2 };
}

/** The region holding every point, or null when there are none. */
export function regionForPoints(points: GeoPoint[]): MapRegion | null {
  if (points.length === 0) return null;
  const lats = points.map(point => point.lat);
  const lngs = points.map(point => point.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const latitude = (minLat + maxLat) / 2;
  const minDelta = MIN_FIT_SPAN_M / METERS_PER_DEGREE_LAT;
  return {
    latitude,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.min(150, Math.max(minDelta, (maxLat - minLat) * FIT_PADDING)),
    longitudeDelta: Math.min(300, Math.max(minDelta, (maxLng - minLng) * FIT_PADDING)),
  };
}
