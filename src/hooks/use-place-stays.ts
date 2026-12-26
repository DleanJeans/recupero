import { useMemo } from 'react';
import { useCuesStore } from '../store/cues-store';
import { useSunlightStore } from '../store/sunlight-store';
import { getPlaceStays, type SunlightPlaceStay } from '../utils/sunlight-timeline-utils';
import { getPastIndoorPlaces } from '../utils/sunlight-utils';

/**
 * Your stays at saved places, from the arrivals and departures Sunlight records. Places that count as outside have
 * none. With Sunlight off nothing is running, so no stay is left open.
 */
export function usePlaceStays(now: number): SunlightPlaceStay[] {
  const places = useCuesStore(state => state.places);
  const enabled = useSunlightStore(state => state.enabled);
  const events = useSunlightStore(state => state.events);
  const samples = useSunlightStore(state => state.samples);
  const trackingSince = useSunlightStore(state => state.trackingSince);
  const enterDwellMin = useSunlightStore(state => state.enterDwellMin);
  const outdoorPlaceIds = useSunlightStore(state => state.outdoorPlaceIds);
  const exitExtraM = useSunlightStore(state => state.exitExtraM);

  return useMemo(() => {
    const indoor = getPastIndoorPlaces(places, [], outdoorPlaceIds, exitExtraM);
    const stays = getPlaceStays(events, samples, indoor, trackingSince, now, enterDwellMin);
    return enabled ? stays : stays.filter(stay => !stay.ongoing);
  }, [places, enabled, events, samples, trackingSince, enterDwellMin, outdoorPlaceIds, exitExtraM, now]);
}
