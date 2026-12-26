import type { GeoPoint } from '../../utils/geofence-utils';

export interface PlacesMapPin extends GeoPoint {
  id: string;
  name: string;
  /** Emoji, mix, stack or image URL. */
  icon: string;
  /** Short line under the name, e.g. "3h 20m". */
  value?: string;
  /** Circle diameter in px. */
  size: number;
  color: string;
  selected: boolean;
  /** More than 1: several places shown as one numbered pin. */
  count: number;
}

export interface PlacesMapCircle extends GeoPoint {
  id: string;
  radiusM: number;
  color: string;
  selected: boolean;
}

export interface PlacesMapView {
  center: GeoPoint;
  metersPerPx: number;
  /** The user moved the map (not the app). */
  isGesture: boolean;
}

export interface PlacesMapHandle {
  /** Zooms out or in until all these points show. */
  fit: (points: GeoPoint[]) => void;
  /** Centres the point with about `spanM` metres from top to bottom. */
  focus: (point: GeoPoint, spanM: number) => void;
  zoomBy: (factor: number) => void;
}

export interface PlacesMapProps {
  pins: PlacesMapPin[];
  circles: PlacesMapCircle[];
  userPoint: GeoPoint | null;
  /** Pins fade out of the way while a place is being placed. */
  dimPins: boolean;
  onPinPress: (id: string) => void;
  onViewChange: (view: PlacesMapView) => void;
  onPress: () => void;
  onLongPress: (point: GeoPoint) => void;
  onReady: () => void;
}

/** A place being added or moved on the map, before it is saved. */
export interface PlaceDraft {
  /** Unset for a new place. */
  id?: string;
  name: string;
  emoji: string;
  address: string;
  radiusM: number;
  isHome: boolean;
  point: GeoPoint;
}
