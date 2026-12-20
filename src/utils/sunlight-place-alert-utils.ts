import type { SunlightPause } from '../types/sunlight';
import { getSunTimes } from './sun-utils';
import { getActivePause } from './sunlight-utils';

export const SUNLIGHT_PLACE_ALERT_KIND = 'sunlight-place';
const ARRIVE_ALERT_ID_PREFIX = 'sunlight-arrive:';

export interface SunlightPlaceAlertData {
  kind: typeof SUNLIGHT_PLACE_ALERT_KIND;
  [key: string]: unknown;
}

export function isSunlightPlaceAlertData(data: unknown): data is SunlightPlaceAlertData {
  if (typeof data !== 'object' || data === null) return false;
  return (data as { kind?: unknown }).kind === SUNLIGHT_PLACE_ALERT_KIND;
}

/** One pending "arrived" alert per place, so a repeated enter (geofence jitter) doesn't restart its wait. */
export function getSunlightArriveAlertId(placeId: string): string {
  return `${ARRIVE_ALERT_ID_PREFIX}${placeId}`;
}

/** Whether the sun is up at `now` where you are; unknown position counts as up (better to say "counting"). */
export function isSunUpAt(now: number, point: { lat: number; lng: number } | undefined): boolean {
  if (!point) return true;
  const sun = getSunTimes(now, point.lat, point.lng);
  if (sun.polar) return sun.polar === 'day';
  return sun.sunrise != null && sun.sunset != null && now >= sun.sunrise && now < sun.sunset;
}

/** Arrive/leave alerts go out only while Sunlight is tracking, the setting is on and detection isn't paused. */
export function shouldSendSunlightPlaceAlert(options: {
  enabled: boolean;
  placeAlerts: boolean;
  pause: SunlightPause | undefined;
  now: number;
}): boolean {
  return options.enabled && options.placeAlerts && !getActivePause(options.pause, options.now);
}

/** What the arrive or leave notification says. */
export function getSunlightPlaceAlertContent(
  kind: 'enter' | 'exit',
  placeName: string,
  sunUp: boolean,
): { title: string; body: string } {
  const name = placeName.trim() || 'a saved place';
  if (kind === 'enter') {
    return { title: `Arrived at ${name}`, body: 'Sunlight stopped counting time outside.' };
  }
  return {
    title: `Left ${name}`,
    body: sunUp ? 'Sunlight is counting your time outside.' : "The sun is down, so time outside won't count yet.",
  };
}
