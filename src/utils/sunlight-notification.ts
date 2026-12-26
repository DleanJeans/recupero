import { SunlightNotification } from '../../modules/sunlight-notification';
import { useCuesStore } from '../store/cues-store';
import { useSettingsStore } from '../store/settings-store';
import { useSunlightStore } from '../store/sunlight-store';
import { startOfOperationalDay } from './sun-utils';
import { addStayGapRanges, backdateOngoingOutside, getPlaceStays } from './sunlight-timeline-utils';
import {
  calibrateWeather,
  getActivePause,
  getPastIndoorPlaces,
  getPausedRanges,
  getRunningManualSession,
  getSunlightDay,
  getSunlightNotificationPlan,
  getSunlightPresence,
  getSunReferencePoint,
  subtractSunlightRanges,
} from './sunlight-utils';

let lastPlanKey: string | null = null;
let pauseEndTimer: ReturnType<typeof setTimeout> | undefined;

/** Brings the notification back when a timed pause runs out, as long as the app is still running. */
function refreshAtPauseEnd(until: number | undefined, now: number): void {
  clearTimeout(pauseEndTimer);
  if (until != null) pauseEndTimer = setTimeout(syncSunlightNotification, until - now + 1000);
}

/**
 * Shows the live "counting sunlight" notification while you're out in daylight and hides it otherwise.
 * Called after every arrive/leave event (also from the background geofence task), position check and
 * weather refresh. A no-op on builds without the native module.
 */
export function syncSunlightNotification(): void {
  if (!SunlightNotification) return;
  const { places, removedPlaces } = useCuesStore.getState();
  const {
    enabled,
    liveNotification,
    outdoorPlaceIds,
    exitExtraM,
    enterDwellMin,
    trail,
    events,
    deletedRanges,
    pause,
    pauses,
    samples,
    weather: rawWeather,
    luxCalibrations,
    eyeLevelFactors,
    manualSessions,
    trackingSince,
    goalMinutes,
  } = useSunlightStore.getState();
  const weather = calibrateWeather(rawWeather, luxCalibrations, eyeLevelFactors);
  const now = Date.now();
  refreshAtPauseEnd(getActivePause(pause, now)?.until, now);
  let plan = null;
  // Paused: nothing is counting, so there's no notification. A manual session has its own light level, which
  // the notification's weather curve doesn't know about.
  if (enabled && liveNotification && !getActivePause(pause, now) && !getRunningManualSession(manualSessions, now)) {
    const indoor = getPastIndoorPlaces(places, removedPlaces, outdoorPlaceIds, exitExtraM);
    const stays = getPlaceStays(events, samples, indoor, trackingSince, now, enterDwellMin);
    const presence = backdateOngoingOutside(
      getSunlightPresence(events, samples, indoor, trackingSince, now, trail, enterDwellMin),
      stays,
      now,
    );
    const point = getSunReferencePoint(samples, places);
    const today = getSunlightDay(
      startOfOperationalDay(now, useSettingsStore.getState().dayCutoffHour),
      subtractSunlightRanges(addStayGapRanges(presence.ranges, stays, trail), [
        ...deletedRanges,
        ...getPausedRanges(pauses, pause),
      ]),
      point,
      weather,
      now,
      manualSessions,
    );
    plan = getSunlightNotificationPlan(presence, today, goalMinutes, weather, now);
  }
  try {
    if (plan) {
      // Restart only when something other than the clock changed (the service counts up on its own).
      const key = JSON.stringify({ ...plan, snapshotAt: 0, luxMinutes: 0, minutes: 0 });
      if (key === lastPlanKey) return;
      lastPlanKey = key;
      SunlightNotification.start(JSON.stringify(plan));
    } else {
      if (lastPlanKey === '') return;
      lastPlanKey = '';
      SunlightNotification.stop();
    }
  } catch (error) {
    console.warn('Sunlight notification failed', error);
  }
}
