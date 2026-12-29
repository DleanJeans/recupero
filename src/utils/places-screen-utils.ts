import { differenceInCalendarDays, format } from 'date-fns';
import type { BehaviorEntry } from '../types/behavior';
import type { Cue, SavedPlace } from '../types/cue';
import { placeCueRef } from './cue-utils';
import { addDaysToDateString, toDateString } from './date-utils';
import { distanceMeters, type GeoPoint } from './geofence-utils';
import { getPlaceLogStats } from './place-sort-utils';
import type { SunlightPlaceStay } from './sunlight-timeline-utils';
import { formatCompactDate, formatDuration, formatTime } from './time-utils';

export const PLACE_WEEK_DAYS = 7;
/** Places further than this from you stay in the list, but the map doesn't zoom out to show them. */
export const NEARBY_PLACE_M = 9000;
/** Pins closer than this on screen join into one with a number. */
export const PIN_CLUSTER_PX = 42;
/** Leaving a place for less than this is still the same visit. */
const SAME_VISIT_GAP_MS = 10 * 60_000;
const MS_PER_MINUTE = 60_000;

export interface PlaceWeek {
  /** Minutes on each of the last 7 days, oldest first; the last one is today. */
  days: number[];
  /** The dates of `days`, "yyyy-MM-dd". */
  dates: string[];
  totalMin: number;
  visits: number;
  /** When the running stay started. Undefined when you're not there. */
  hereSince?: number;
  /** When you last left (any day still on record). */
  lastLeft?: number;
}

/** A week of stays at one place. Days start at the day cut-off, like the rest of the app. */
export function getPlaceWeek(stays: SunlightPlaceStay[], placeId: string, now: number, dayCutoffHour = 0): PlaceWeek {
  const today = toDateString(new Date(now), dayCutoffHour);
  const dates = Array.from({ length: PLACE_WEEK_DAYS }, (_, i) => addDaysToDateString(today, i - PLACE_WEEK_DAYS + 1));
  const ms = new Array<number>(PLACE_WEEK_DAYS).fill(0);
  const week: PlaceWeek = { days: [], dates, totalMin: 0, visits: 0 };
  let previousEnd: number | undefined;

  for (const stay of stays.filter(item => item.placeId === placeId).sort((a, b) => a.start - b.start)) {
    if (stay.ongoing) week.hereSince = stay.start;
    else week.lastLeft = Math.max(week.lastLeft ?? 0, stay.end);
    let inWeek = false;
    // Split at each day boundary, so an overnight stay counts on both days
    for (let at = stay.start; at < stay.end; ) {
      const date = toDateString(new Date(at), dayCutoffHour);
      const boundary = new Date(at);
      boundary.setHours(dayCutoffHour, 0, 0, 0);
      while (boundary.getTime() <= at) boundary.setDate(boundary.getDate() + 1);
      const end = Math.min(stay.end, boundary.getTime());
      const index = dates.indexOf(date);
      if (index >= 0) {
        ms[index] += end - at;
        inWeek = true;
      }
      at = end;
    }
    if (inWeek && (previousEnd == null || stay.start - previousEnd > SAME_VISIT_GAP_MS)) week.visits++;
    if (inWeek) previousEnd = stay.end;
  }

  week.days = ms.map(value => Math.round(value / MS_PER_MINUTE));
  week.totalMin = week.days.reduce((sum, value) => sum + value, 0);
  return week;
}

/** "45m", "2h", "2h 5m", and from a day on "5d 20h". */
export function formatPlaceDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  // Days and hours only: minutes are dropped
  if (minutes >= 24 * 60) return formatDuration(Math.floor(minutes / 60) * 60 * MS_PER_MINUTE);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

/** "260 m", "1.4 km", "38 km". */
export function formatPlaceDistance(meters: number): string {
  if (meters < 950) return `${Math.round(meters / 10) * 10} m`;
  if (meters < 9950) return `${(meters / 1000).toFixed(1)} km`;
  return `${Math.round(meters / 1000)} km`;
}

/** The place you're at first, then nearest first. Without your position: Home, then by name. */
export function sortPlacesByDistance(places: SavedPlace[], from: GeoPoint | null, hereId?: string): SavedPlace[] {
  return [...places].sort(
    (a, b) =>
      Number(b.id === hereId) - Number(a.id === hereId) ||
      (from ? distanceMeters(from, a) - distanceMeters(from, b) : Number(b.isHome) - Number(a.isHome)) ||
      a.name.localeCompare(b.name),
  );
}

/** What the map opens on: you and the places around you, or every place when none is near. */
export function getPlacesToShow(places: GeoPoint[], user: GeoPoint | null): GeoPoint[] {
  if (!user) return places;
  const near = places.filter(place => distanceMeters(user, place) < NEARBY_PLACE_M);
  if (near.length > 0 || places.length === 0) return [...near, user];
  return places;
}

export interface PinCluster<T> {
  /** The pin that stands for the group; the group is drawn where it is. */
  items: [T, ...T[]];
}

/**
 * Joins pins that would overlap at this zoom. Earlier items win, so pass the selected place and the one you're at
 * first. The selected pin never takes others in.
 */
export function clusterPins<T extends GeoPoint & { id: string }>(
  pins: T[],
  metersPerPixel: number,
  selectedId?: string,
): PinCluster<T>[] {
  const clusters: PinCluster<T>[] = [];
  for (const pin of pins) {
    const near = clusters.find(cluster => distanceMeters(cluster.items[0], pin) < PIN_CLUSTER_PX * metersPerPixel);
    if (near && near.items[0].id !== selectedId) near.items.push(pin);
    // A pin under the selected one is left out until you zoom in
    else if (!near) clusters.push({ items: [pin] });
  }
  return clusters;
}

export interface PlaceUses {
  /** Behaviours logged here in the last 90 days, most first. */
  logged: { behavior: BehaviorEntry; count: number }[];
  /** Behaviours that log time spent here by themselves. */
  autoLogs: string[];
  /** Reminders that are on and use this place. */
  reminders: number;
}

export function getPlaceUses(
  placeId: string,
  behaviors: BehaviorEntry[],
  cues: Cue[],
  now: number,
  maxLogged = 6,
): PlaceUses {
  const ref = placeCueRef(placeId);
  return {
    logged: behaviors
      .map(behavior => ({ behavior, count: getPlaceLogStats(behavior, ref, now).count }))
      .filter(item => item.count > 0)
      .sort((a, b) => b.count - a.count || a.behavior.name.localeCompare(b.behavior.name))
      .slice(0, maxLogged),
    autoLogs: behaviors
      .filter(behavior => behavior.autoLogPlaces?.placeIds.includes(placeId))
      .map(behavior => behavior.name),
    reminders: cues.filter(
      cue =>
        cue.enabled &&
        [cue.trigger, ...(cue.conditions ?? [])].some(t => t.type === 'location' && t.placeId === placeId),
    ).length,
  };
}

/** Circle as a ring of [lng, lat] points, for maps that only draw polygons. */
export function circleRing(center: GeoPoint, radiusM: number, steps = 48): [number, number][] {
  const latStep = radiusM / 111_320;
  const lngStep = latStep / Math.max(0.01, Math.cos((center.lat * Math.PI) / 180));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (2 * Math.PI * (i % steps)) / steps;
    return [center.lng + lngStep * Math.cos(angle), center.lat + latStep * Math.sin(angle)];
  });
}

/** Ground distance one screen pixel covers when `latitudeDelta` degrees fill `heightPx`. */
export function metersPerPixel(latitudeDelta: number, heightPx: number): number {
  return (latitudeDelta * 111_320) / Math.max(1, heightPx);
}

/** "Today, 2:30 PM", "Yesterday, 6:05 PM", "Wed, 11:20 PM", "Dec 12". */
export function formatLastHere(ts: number, now: number): string {
  const days = differenceInCalendarDays(now, ts);
  if (days > 6) return format(ts, 'MMM d');
  const day = days === 0 ? 'Today' : days === 1 ? 'Yesterday' : format(ts, 'EEE');
  return `${day}, ${format(ts, 'h:mm a')}`;
}

/**
 * When the running stay started: "11:36 PM" today, else "yesterday, 11:36 PM", "Mon, 11:36 PM" or "Dec 12, 11:36 PM".
 * Today and yesterday go by the day cut-off.
 */
export function formatHereSince(ts: number, now: number, dayCutoffHour = 0, hour12?: boolean): string {
  const time = formatTime(ts, hour12);
  const day = toDateString(new Date(ts), dayCutoffHour);
  const today = toDateString(new Date(now), dayCutoffHour);
  if (day === today) return time;
  if (day === addDaysToDateString(today, -1)) return `yesterday, ${time}`;
  const date = differenceInCalendarDays(now, ts) > 6 ? formatCompactDate(ts) : format(ts, 'EEE');
  return `${date}, ${time}`;
}

/** Bigger pins for places you spend more time at. */
export function pinSize(totalMin: number, maxMin: number): number {
  return totalMin > 0 ? Math.round(36 + 20 * Math.sqrt(totalMin / Math.max(1, maxMin))) : 36;
}
