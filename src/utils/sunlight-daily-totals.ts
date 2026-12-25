import { useCuesStore } from '../store/cues-store';
import { useSettingsStore } from '../store/settings-store';
import { useSunlightStore } from '../store/sunlight-store';
import { mergeSunlightTotals } from './sunlight-daily-totals-utils';
import { addStayGapRanges, backdateOngoingOutside, getPlaceStays } from './sunlight-timeline-utils';
import {
  getPastIndoorPlaces,
  getPausedRanges,
  getSunlightDays,
  getSunlightPresence,
  getSunReferencePoint,
  subtractSunlightRanges,
} from './sunlight-utils';

/** Saves the past week's minutes of sun per day, worked out the same way as on the Sunlight screen. */
export function saveSunlightDailyTotals(now = Date.now()): void {
  const sunlight = useSunlightStore.getState();
  if (!sunlight.enabled) return;
  const { places, removedPlaces } = useCuesStore.getState();
  const { dayCutoffHour } = useSettingsStore.getState();
  const { events, samples, trail, trackingSince, enterDwellMin } = sunlight;
  const indoor = getPastIndoorPlaces(places, removedPlaces, sunlight.outdoorPlaceIds, sunlight.exitExtraM);
  const stays = getPlaceStays(events, samples, indoor, trackingSince, now, enterDwellMin);
  const presence = backdateOngoingOutside(
    getSunlightPresence(events, samples, indoor, trackingSince, now, trail, enterDwellMin),
    stays,
    now,
  );
  const ranges = subtractSunlightRanges(addStayGapRanges(presence.ranges, stays, trail), [
    ...sunlight.deletedRanges,
    ...getPausedRanges(sunlight.pauses, sunlight.pause),
  ]);
  const days = getSunlightDays(
    ranges,
    getSunReferencePoint(samples, places),
    sunlight.weather,
    now,
    undefined,
    sunlight.manualSessions,
    dayCutoffHour,
  );
  const totals = mergeSunlightTotals(sunlight.dailyMinutes, days, trackingSince);
  if (totals !== sunlight.dailyMinutes) sunlight.setDailyMinutes(totals);
}
