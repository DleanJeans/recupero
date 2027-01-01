import { useCuesStore } from '../store/cues-store';
import { usePeopleStore } from '../store/people-store';
import { useSunlightStore } from '../store/sunlight-store';
import { getHomeStays, getPeopleHomeIds, type HomeStay, registerHomeStayReader } from './home-stay-utils';
import { getPlaceStays } from './sunlight-timeline-utils';
import { getPastIndoorPlaces } from './sunlight-utils';

const MS_PER_MINUTE = 60_000;

let cache: { key: readonly unknown[]; stays: HomeStay[] } | undefined;

/** What the stays are worked out from, to tell whether they may have changed. */
export function readHomeStayInput() {
  const { enabled, events, samples, trackingSince, enterDwellMin, outdoorPlaceIds, exitExtraM } =
    useSunlightStore.getState();
  const { people } = usePeopleStore.getState();
  const { places } = useCuesStore.getState();
  return [people, places, enabled, events, samples, trackingSince, enterDwellMin, outdoorPlaceIds, exitExtraM] as const;
}

/**
 * Stays at people's homes up to `now`, from the arrivals and departures Sunlight records (like the time shown on
 * Places). Worked out once a minute at most, since running timers ask every few seconds.
 */
function read(now: number): HomeStay[] {
  const input = readHomeStayInput();
  const [people, places, enabled, events, samples, trackingSince, enterDwellMin, outdoorPlaceIds, exitExtraM] = input;
  if (getPeopleHomeIds(people).size === 0) return [];
  const key = [...input, Math.floor(now / MS_PER_MINUTE)];
  if (!cache || key.some((value, index) => value !== cache?.key[index])) {
    const indoor = getPastIndoorPlaces(places, [], outdoorPlaceIds, exitExtraM);
    const stays = getPlaceStays(events, samples, indoor, trackingSince, now, enterDwellMin);
    // With Sunlight off nothing is watching, so nobody would hear you leave
    cache = { key, stays: getHomeStays(enabled ? stays : stays.filter(stay => !stay.ongoing), people, places) };
  }
  return cache.stays.map(stay => (stay.ongoing ? { ...stay, end: Math.max(now, stay.start) } : stay));
}

registerHomeStayReader(read);
