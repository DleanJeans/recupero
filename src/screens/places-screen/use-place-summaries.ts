import { useEffect, useMemo, useState } from 'react';
import { usePlaceStays } from '../../hooks/use-place-stays';
import { useCuesStore } from '../../store/cues-store';
import { useSettingsStore } from '../../store/settings-store';
import { useSunlightStore } from '../../store/sunlight-store';
import { getPlaceWeek, type PlaceWeek } from '../../utils/places-screen-utils';

const REFRESH_MS = 30_000;

/** The last 7 days at each saved place. Places that count as outside have no week. */
export function usePlaceSummaries() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), REFRESH_MS);
    return () => clearInterval(timer);
  }, []);
  const places = useCuesStore(state => state.places);
  const outdoorIds = useSunlightStore(state => state.outdoorPlaceIds);
  const sunlightOn = useSunlightStore(state => state.enabled);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const stays = usePlaceStays(now);

  const weeks = useMemo(
    () =>
      new Map<string, PlaceWeek | undefined>(
        places.map(place => [
          place.id,
          outdoorIds.includes(place.id) ? undefined : getPlaceWeek(stays, place.id, now, dayCutoffHour),
        ]),
      ),
    [places, outdoorIds, stays, now, dayCutoffHour],
  );

  return { now, weeks, sunlightOn };
}
