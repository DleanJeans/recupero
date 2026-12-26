import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import type { JournalPlaces } from '../journal-editor/messages';
import { useCuesStore } from '../store/cues-store';
import { findPlaceAtPoint, type GeoPoint } from '../utils/geofence-utils';
import { cleanPlaceName } from '../utils/journal-text-utils';
import { getCurrentPoint, getCurrentPointIfPermitted, reverseGeocodeArea } from '../utils/location-utils';

/** How often the place is read again while the journal is open. */
const REFRESH_MS = 2 * 60_000;

/**
 * Where the writer is, for the lines written now: a saved place's name, else the street or area. Nothing is read, and
 * no permission asked, until writing starts.
 */
export function useJournalPlaces(writing: boolean): JournalPlaces {
  const saved = useCuesStore(state => state.places);
  const [started, setStarted] = useState(false);
  const [fix, setFix] = useState<{ point: GeoPoint; area: string | null } | null>(null);

  useEffect(() => {
    if (writing) setStarted(true);
  }, [writing]);

  useEffect(() => {
    if (!started) return;
    let cancelled = false;
    const read = async (getPoint: () => Promise<GeoPoint | null>) => {
      const point = await getPoint().catch(() => null);
      const area = point ? await reverseGeocodeArea(point) : null;
      if (!cancelled) setFix(point ? { point, area } : null);
    };
    // Asks for location access the first time only
    read(getCurrentPoint);
    const again = () => read(getCurrentPointIfPermitted);
    const timer = setInterval(again, REFRESH_MS);
    const appState = AppState.addEventListener('change', next => {
      // The place may be another one by the time the app is back
      if (next === 'background') setFix(null);
      else if (next === 'active') again();
    });
    return () => {
      cancelled = true;
      clearInterval(timer);
      appState.remove();
    };
  }, [started]);

  return useMemo(() => {
    const name = fix ? (findPlaceAtPoint(saved, fix.point)?.name ?? fix.area) : null;
    const icons = Object.fromEntries(
      saved.map(place => [cleanPlaceName(place.name), place.emoji || (place.isHome ? '🏠' : '📍')]),
    );
    return { here: name ? cleanPlaceName(name) || null : null, icons };
  }, [fix, saved]);
}
