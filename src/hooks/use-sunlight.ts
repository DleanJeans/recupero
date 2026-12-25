import { useEffect, useMemo, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { useCuesStore } from '../store/cues-store';
import { useSettingsStore } from '../store/settings-store';
import { useSunlightStore } from '../store/sunlight-store';
import type {
  SunlightDay,
  SunlightManualSession,
  SunlightPause,
  SunlightRange,
  SunlightWeather,
} from '../types/sunlight';
import type { GeoPoint } from '../utils/geofence-utils';
import { hasBackgroundLocationPermission } from '../utils/reminder-geofencing';
import { addLocalDays, getSunTimes, startOfOperationalDay } from '../utils/sun-utils';
import { addStayGapRanges, backdateOngoingOutside, getPlaceStays } from '../utils/sunlight-timeline-utils';
import {
  calibrateWeather,
  formatLux,
  formatPauseUntil,
  getActivePause,
  getCalibrationFactorAt,
  getEyeLevelFactorAt,
  getLuxAt,
  getPastIndoorPlaces,
  getPausedRanges,
  getRunningManualSession,
  getSunlightDays,
  getSunlightPresence,
  getSunlightStatus,
  getSunReferencePoint,
  isOutNow,
  isSunUp,
  type SunlightStatus,
  subtractSunlightRanges,
  withoutLiveTracking,
} from '../utils/sunlight-utils';
import { formatTime } from '../utils/time-utils';

const TICK_MS = 60_000;
/** Only the phone tracks sunlight; the web shows the minutes synced from it. */
const TRACKS_HERE = Platform.OS !== 'web';

export interface SunlightSnapshot {
  enabled: boolean;
  goalMinutes: number;
  /** Today first, then the six days before. */
  days: SunlightDay[];
  today: SunlightDay;
  outNow: boolean;
  /** Whether the counter is running right now, and why not. */
  status: SunlightStatus;
  locationAllowed: boolean;
  tomorrowSunrise?: number;
  /** Every stretch out since tracking started, and where the sun is worked out from (for other days). */
  ranges: SunlightRange[];
  point?: GeoPoint;
  weather?: SunlightWeather;
  /** Estimated open-ground lux right now (calibrated), while the sun is up and the forecast covers this hour. */
  luxNow?: number;
  /** The same before calibration, to work out a new calibration from a meter reading. */
  rawLuxNow?: number;
  luxCalibration: number;
  /** Share of the light reaching your eyes right now. */
  eyeLevelFactor: number;
  /** When the current stretch outside began, even before it's long enough to count. */
  outSince?: number;
  /** The manual session running now, if any. */
  manualSession?: SunlightManualSession;
  /** Detection paused by hand and not yet resumed, if any. */
  pause?: SunlightPause;
  hasPlaces: boolean;
  /** Indoor places you're inside now (their exit radius), per the position checks and geofences. */
  insidePlaceIds: string[];
  /** False on the web: nothing is tracked there, it only shows what the phone synced. */
  tracksHere: boolean;
  now: number;
}

/** "Allow all the time" location, re-checked when Recupero comes back to the foreground. */
function useBackgroundLocationAllowed(): boolean {
  const [allowed, setAllowed] = useState(true);
  useEffect(() => {
    if (!TRACKS_HERE) return;
    let active = true;
    const check = () =>
      hasBackgroundLocationPermission()
        .then(result => active && setAllowed(result))
        .catch(() => undefined);
    check();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') check();
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return allowed;
}

/** Today's (and the past week's) outdoor time while the sun was up, refreshed each minute. */
export function useSunlight(): SunlightSnapshot {
  const places = useCuesStore(state => state.places);
  const removedPlaces = useCuesStore(state => state.removedPlaces);
  const enabled = useSunlightStore(state => state.enabled);
  const goalMinutes = useSunlightStore(state => state.goalMinutes);
  const outdoorPlaceIds = useSunlightStore(state => state.outdoorPlaceIds);
  const exitExtraM = useSunlightStore(state => state.exitExtraM);
  const enterDwellMin = useSunlightStore(state => state.enterDwellMin);
  const events = useSunlightStore(state => state.events);
  const trail = useSunlightStore(state => state.trail);
  const samples = useSunlightStore(state => state.samples);
  const manualSessions = useSunlightStore(state => state.manualSessions);
  const deletedRanges = useSunlightStore(state => state.deletedRanges);
  const pause = useSunlightStore(state => state.pause);
  const pauses = useSunlightStore(state => state.pauses);
  const rawWeather = useSunlightStore(state => state.weather);
  const luxCalibrations = useSunlightStore(state => state.luxCalibrations);
  const eyeLevelFactors = useSunlightStore(state => state.eyeLevelFactors);
  const trackingSince = useSunlightStore(state => state.trackingSince);
  const locationAllowed = useBackgroundLocationAllowed();
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const interval = setInterval(() => setTick(value => value + 1), TICK_MS);
    return () => clearInterval(interval);
  }, [enabled]);

  return useMemo(() => {
    const now = Date.now();
    const weather = calibrateWeather(rawWeather, luxCalibrations, eyeLevelFactors);
    const indoor = getPastIndoorPlaces(places, removedPlaces, outdoorPlaceIds, exitExtraM);
    const stays = getPlaceStays(events, samples, indoor, trackingSince, now, enterDwellMin);
    const presence = backdateOngoingOutside(
      getSunlightPresence(events, samples, indoor, trackingSince, now, trail, enterDwellMin),
      stays,
      now,
    );
    const point = getSunReferencePoint(samples, places);
    const ranges = subtractSunlightRanges(addStayGapRanges(presence.ranges, stays, trail), [
      ...deletedRanges,
      ...getPausedRanges(pauses, pause),
    ]);
    const days = getSunlightDays(ranges, point, weather, now, undefined, manualSessions, dayCutoffHour);
    const tomorrow = point
      ? getSunTimes(addLocalDays(startOfOperationalDay(now, dayCutoffHour), 1), point.lat, point.lng)
      : undefined;
    const manualSession = getRunningManualSession(manualSessions, now);
    const autoStatus = getSunlightStatus(
      presence.insidePlaceIds,
      days[0],
      now,
      locationAllowed,
      id => [...places, ...removedPlaces].find(place => place.id === id)?.name,
    );
    const sunUp = isSunUp(days[0], now);
    const activePause = getActivePause(pause, now);
    // A session you started by hand outranks a pause; a pause outranks what the position says.
    const status: SunlightStatus =
      manualSession && sunUp
        ? {
            kind: 'counting',
            label: `Counting · manual session${manualSession.lux != null ? ` at ${formatLux(manualSession.lux)}` : ''}`,
          }
        : activePause
          ? {
              kind: 'paused',
              label: `Paused by you · ${formatPauseUntil(activePause.until, now, formatTime, activePause.pin != null)}`,
            }
          : autoStatus;
    const luxNow = weather && sunUp ? getLuxAt(now, weather.hours, weather.calibration) : undefined;
    const rawLuxNow = rawWeather && sunUp ? getLuxAt(now, rawWeather.hours) : undefined;
    const snapshot: SunlightSnapshot = {
      enabled,
      goalMinutes,
      luxNow,
      rawLuxNow,
      luxCalibration: getCalibrationFactorAt(luxCalibrations, now),
      eyeLevelFactor: getEyeLevelFactorAt(eyeLevelFactors, now),
      days,
      today: days[0],
      outNow: isOutNow(ranges, now) || manualSession != null,
      manualSession,
      pause: activePause,
      outSince: presence.outSince,
      status,
      locationAllowed,
      tomorrowSunrise: tomorrow?.sunrise,
      ranges,
      point,
      weather,
      hasPlaces: indoor.length > 0,
      insidePlaceIds: presence.insidePlaceIds ?? [],
      tracksHere: true,
      now,
    };
    return TRACKS_HERE ? snapshot : withoutLiveTracking(snapshot);
    // tick re-reads the clock each minute.
  }, [
    enabled,
    events,
    trail,
    deletedRanges,
    pause,
    pauses,
    goalMinutes,
    locationAllowed,
    outdoorPlaceIds,
    exitExtraM,
    enterDwellMin,
    places,
    removedPlaces,
    samples,
    manualSessions,
    trackingSince,
    rawWeather,
    luxCalibrations,
    eyeLevelFactors,
    dayCutoffHour,
    tick,
  ]);
}
