import type { SavedPlace } from '../types/cue';
import type { SunlightPresenceSample, SunlightRange, SunlightStretch, SunlightTrailPoint } from '../types/sunlight';
import { distanceMeters, type GeoPoint } from './geofence-utils';
import {
  getPresenceEvents,
  hasTrailPointIn,
  MAX_OUTDOOR_STRETCH_MS,
  MIN_OUTDOOR_MS,
  type PlaceEvent,
  pruneTrail,
  roundCoordinate,
  subtractSunlightRanges,
} from './sunlight-utils';

const MS_PER_MINUTE = 60_000;

/** Outside Mode keeps a trail point once you've moved this far from the last one. */
export const TRAIL_STEP_M = 15;
/** Fixes vaguer than this would draw zig-zags, so the trail skips them. */
export const TRAIL_MAX_ACCURACY_M = 30;
/** About 1 m: plenty for a line on the map. */
export const TRAIL_COORD_DECIMALS = 5;
/** A coarse position check this close to a trail point adds nothing to the line. */
const SAMPLE_NEAR_TRAIL_MS = 2 * MS_PER_MINUTE;

/** Whether a new fix is worth adding to the Outside Mode trail (moved far enough since the last point). */
export function shouldRecordTrailPoint(
  last: SunlightTrailPoint | undefined,
  point: GeoPoint,
  accuracyM: number | null | undefined,
): boolean {
  if (accuracyM != null && accuracyM > TRAIL_MAX_ACCURACY_M) return false;
  if (!last) return true;
  return distanceMeters(last, point) >= TRAIL_STEP_M;
}

/** Appends trail points (rounded), keeping the trail in time order and within its size and age limits. */
export function addTrailPoints(trail: SunlightTrailPoint[], points: SunlightTrailPoint[]): SunlightTrailPoint[] {
  if (points.length === 0) return trail;
  const rounded = points.map(point => ({
    ts: point.ts,
    lat: roundCoordinate(point.lat, TRAIL_COORD_DECIMALS),
    lng: roundCoordinate(point.lng, TRAIL_COORD_DECIMALS),
  }));
  return pruneTrail([...trail, ...rounded].sort((a, b) => a.ts - b.ts));
}

/** A stretch of time at one indoor place. */
export interface SunlightPlaceStay extends SunlightRange {
  placeId: string;
  ongoing: boolean;
}

/**
 * Which indoor place you were at and when, from the same arrivals, departures and position checks that decide
 * the outdoor time. With two overlapping places, the one you arrived at last wins.
 */
export function getPlaceStays(
  activity: PlaceEvent[],
  samples: SunlightPresenceSample[],
  indoorPlaces: SavedPlace[],
  since: number,
  now: number,
  enterDwellMin = 0,
): SunlightPlaceStay[] {
  const indoorIds = new Set(indoorPlaces.map(place => place.id));
  const stays: SunlightPlaceStay[] = [];
  let inside = null as string[] | null;
  let current = null as { placeId: string; start: number } | null;

  for (const event of getPresenceEvents(activity, samples, indoorIds, enterDwellMin, now)) {
    if (event.ts > now) break;
    if (event.kind === 'sample') {
      inside = event.placeId ? [event.placeId] : [];
    } else if (event.placeId) {
      const placeId = event.placeId;
      const others: string[] = (inside ?? []).filter((id: string) => id !== placeId);
      inside = event.kind === 'enter' ? [...others, placeId] : others;
    }
    const at: string | undefined = current && inside?.includes(current.placeId) ? current.placeId : inside?.at(-1);
    if (at === current?.placeId) continue;
    if (current) stays.push({ placeId: current.placeId, start: current.start, end: event.ts, ongoing: false });
    current = at ? { placeId: at, start: event.ts } : null;
  }
  if (current) stays.push({ placeId: current.placeId, start: current.start, end: now, ongoing: true });
  return stays.filter(stay => stay.end > since).map(stay => ({ ...stay, start: Math.max(stay.start, since) }));
}

export type SunlightTimelineItem =
  | (SunlightRange & { kind: 'session'; stretch: SunlightStretch; luxMinutes?: number })
  | (SunlightRange & { kind: 'place'; placeId: string; ongoing: boolean })
  | (SunlightRange & { kind: 'pause'; ongoing: boolean });

/** Light dose of one session: average light at your eyes × its minutes. */
export function getStretchLuxMinutes(stretch: SunlightStretch): number | undefined {
  if (stretch.eyeLux == null) return undefined;
  return (stretch.eyeLux * (stretch.end - stretch.start)) / MS_PER_MINUTE;
}

interface TimelineInput {
  dayStart: number;
  now: number;
  /** Today's counted sessions (detected and manual). */
  stretches: SunlightStretch[];
  stays: SunlightPlaceStay[];
  /** Every pause, past and running, with its planned end. */
  pauses: SunlightRange[];
  /** Sessions you deleted. */
  deletedRanges?: SunlightRange[];
}

type PauseItem = Extract<SunlightTimelineItem, { kind: 'pause' }>;

/**
 * Joins pauses that have nothing left between them: apart from sessions you deleted, the gap is too short to count.
 * A counted session or a stay starting in between keeps them apart.
 */
function mergePauses(pauses: PauseItem[], others: SunlightTimelineItem[], deletedRanges: SunlightRange[]): PauseItem[] {
  const merged: PauseItem[] = [];
  for (const pause of [...pauses].sort((a, b) => a.start - b.start)) {
    const last = merged.at(-1);
    const uncovered = last && pause.start > last.end ? [{ start: last.end, end: pause.start }] : [];
    const gapMs = subtractSunlightRanges(uncovered, deletedRanges).reduce((sum, gap) => sum + gap.end - gap.start, 0);
    const between = last != null && others.some(item => item.start > last.start && item.start < pause.start);
    if (last && !between && gapMs < MIN_OUTDOOR_MS) {
      merged[merged.length - 1] = {
        ...last,
        end: Math.max(last.end, pause.end),
        ongoing: last.ongoing || pause.ongoing,
      };
    } else {
      merged.push(pause);
    }
  }
  return merged;
}

function clipToDay<T extends SunlightRange>(item: T, dayStart: number, now: number): T | undefined {
  const start = Math.max(item.start, dayStart);
  const end = Math.min(item.end, now);
  return end > start ? { ...item, start, end } : undefined;
}

/**
 * Today as one timeline, newest first: your stays at places, the sessions outside that counted (with their light
 * dose) and the times you paused counting. Short in-and-out blips at a place are dropped.
 */
export function getSunlightTimeline({
  dayStart,
  now,
  stretches,
  stays,
  pauses,
  deletedRanges = [],
}: TimelineInput): SunlightTimelineItem[] {
  const items: SunlightTimelineItem[] = stretches.map(stretch => ({
    kind: 'session',
    start: stretch.start,
    end: stretch.end,
    stretch,
    luxMinutes: getStretchLuxMinutes(stretch),
  }));

  const pauseItems: PauseItem[] = [];
  for (const pause of pauses) {
    const clipped = clipToDay(pause, dayStart, now);
    if (clipped) pauseItems.push({ kind: 'pause', start: clipped.start, end: clipped.end, ongoing: pause.end > now });
  }

  // A session at a place (a balcony at home, a missed departure) splits the stay around it.
  const pieces: SunlightPlaceStay[] = [];
  for (const stay of stays) {
    const clipped = clipToDay(stay, dayStart, now);
    if (!clipped) continue;
    for (const piece of subtractSunlightRanges([clipped], stretches)) {
      pieces.push({ ...clipped, ...piece, ongoing: stay.ongoing && piece.end >= now });
    }
  }
  pieces.sort((a, b) => a.start - b.start);
  const merged: SunlightPlaceStay[] = [];
  for (const piece of pieces) {
    const last = merged.at(-1);
    // Leaving and coming back with nothing counted in between (a GPS blip, a deleted session) is one stay.
    const sessionBetween = last != null && stretches.some(s => s.start >= last.end && s.end <= piece.start);
    if (last && last.placeId === piece.placeId && !sessionBetween) {
      merged[merged.length - 1] = { ...last, end: Math.max(last.end, piece.end), ongoing: piece.ongoing };
    } else {
      merged.push(piece);
    }
  }
  for (const stay of merged) {
    if (!stay.ongoing && stay.end - stay.start < MIN_OUTDOOR_MS) continue;
    items.push({ kind: 'place', placeId: stay.placeId, start: stay.start, end: stay.end, ongoing: stay.ongoing });
  }

  items.push(...mergePauses(pauseItems, items, deletedRanges));

  return items.sort((a, b) => b.start - a.start || b.end - a.end);
}

export interface SunlightPathSegment {
  /** Whether this part of the route was counted as time outside. */
  counted: boolean;
  points: GeoPoint[];
}

interface PathInput {
  dayStart: number;
  now: number;
  trail: SunlightTrailPoint[];
  samples: SunlightPresenceSample[];
  stays: SunlightPlaceStay[];
  places: SavedPlace[];
  stretches: SunlightRange[];
}

/**
 * Today's route for the map: Outside Mode's fine trail, plus your places (while you were at them) and the coarse
 * position checks where there's no trail. Split into runs that counted as outside and runs that didn't.
 */
export function getSunlightPath({
  dayStart,
  now,
  trail,
  samples,
  stays,
  places,
  stretches,
}: PathInput): SunlightPathSegment[] {
  const inDay = (ts: number) => ts >= dayStart && ts <= now;
  const points: Array<GeoPoint & { ts: number }> = trail.filter(point => inDay(point.ts));
  const trailTimes = points.map(point => point.ts);
  const nearTrail = (ts: number) => trailTimes.some(time => Math.abs(time - ts) <= SAMPLE_NEAR_TRAIL_MS);
  for (const sample of samples) {
    if (sample.placeId != null || sample.lat == null || sample.lng == null || !inDay(sample.ts)) continue;
    if (!nearTrail(sample.ts)) points.push({ ts: sample.ts, lat: sample.lat, lng: sample.lng });
  }
  const placeById = new Map(places.map(place => [place.id, place]));
  for (const stay of stays) {
    const place = placeById.get(stay.placeId);
    const clipped = clipToDay(stay, dayStart, now);
    if (!place || !clipped) continue;
    points.push({ ts: clipped.start, lat: place.lat, lng: place.lng });
    points.push({ ts: clipped.end, lat: place.lat, lng: place.lng });
  }
  points.sort((a, b) => a.ts - b.ts);

  const segments: SunlightPathSegment[] = [];
  for (let index = 1; index < points.length; index++) {
    const from = points[index - 1];
    const to = points[index];
    if (from.lat === to.lat && from.lng === to.lng) continue;
    const middle = (from.ts + to.ts) / 2;
    const counted = stretches.some(range => range.start <= middle && middle <= range.end);
    const last = segments.at(-1);
    const fromPoint = { lat: from.lat, lng: from.lng };
    const toPoint = { lat: to.lat, lng: to.lng };
    const lastPoint = last?.points.at(-1);
    if (last && last.counted === counted && lastPoint?.lat === from.lat && lastPoint.lng === from.lng) {
      last.points.push(toPoint);
    } else {
      segments.push({ counted, points: [fromPoint, toPoint] });
    }
  }
  return segments;
}

/** Every coordinate on the path, to fit the map around it. */
export function getPathCoordinates(segments: SunlightPathSegment[]): GeoPoint[] {
  return segments.flatMap(segment => segment.points);
}

/**
 * Outdoor ranges plus the time between leaving one place and arriving at another. Travel counts as outside even
 * when the position checks and geofence events missed it; anything already counted is left alone, and pauses,
 * deleted ranges, manual sessions and daylight are applied afterwards like for any other range.
 */
export function addStayGapRanges(
  ranges: SunlightRange[],
  stays: SunlightPlaceStay[],
  trail?: Array<{ ts: number }>,
): SunlightRange[] {
  const sorted = [...stays].sort((a, b) => a.start - b.start);
  const added: SunlightRange[] = [];
  for (let index = 0; index + 1 < sorted.length; index++) {
    const from = sorted[index];
    const to = sorted[index + 1];
    // Leaving and coming back to the same place is a GPS blip, not a trip.
    if (from.ongoing || from.placeId === to.placeId) continue;
    const gap = { start: from.end, end: to.start };
    // A short gap still counts when Outside Mode followed you through it.
    const followed = hasTrailPointIn(trail, gap);
    if (gap.end <= gap.start || gap.end - gap.start > MAX_OUTDOOR_STRETCH_MS) continue;
    if (gap.end - gap.start < MIN_OUTDOOR_MS && !followed) continue;
    for (const piece of subtractSunlightRanges([gap], ranges)) {
      if (piece.end - piece.start >= MIN_OUTDOOR_MS || followed) added.push(piece);
    }
  }
  return added.length === 0 ? ranges : [...ranges, ...added].sort((a, b) => a.start - b.start);
}

/** A late position check or geofence event can start "outside" minutes after the place stay actually ended. */
const MAX_START_BACKDATE_MS = 10 * 60_000;

/**
 * Starts the session running now when the last stay at a place ended, if that was just before the position said
 * you were out (so a session shows from "Left Home 10:22", not from the later check at 10:24).
 */
export function backdateOngoingOutside<T extends { outSince?: number; ranges: SunlightRange[] }>(
  presence: T,
  stays: SunlightPlaceStay[],
  now: number,
): T {
  const outSince = presence.outSince;
  if (outSince == null || stays.some(stay => stay.ongoing)) return presence;
  const ended = stays.filter(stay => stay.end <= outSince && outSince - stay.end <= MAX_START_BACKDATE_MS);
  if (ended.length === 0) return presence;
  const start = Math.max(...ended.map(stay => stay.end));
  if (start >= outSince) return presence;
  const last = presence.ranges.at(-1);
  const ranges =
    last && last.start === outSince && last.end >= now - 1
      ? [...presence.ranges.slice(0, -1), { ...last, start }]
      : presence.ranges;
  return { ...presence, outSince: start, ranges };
}

/** Time between two stays at different places with nothing counted in it (newest first, as the timeline lists them). */
export function getTimelineGapAfter(items: SunlightTimelineItem[], index: number): SunlightRange | undefined {
  const newer = items[index];
  const older = items[index + 1];
  if (newer?.kind !== 'place' || older?.kind !== 'place' || older.ongoing) return undefined;
  if (newer.placeId === older.placeId) return undefined;
  return newer.start - older.end >= MS_PER_MINUTE / 2 ? { start: older.end, end: newer.start } : undefined;
}

/** Staying put at least this long inside a session is worth offering to cut out. */
export const MIN_DWELL_MS = 10 * MS_PER_MINUTE;
/** Outside Mode trail points are about 1 m exact, so a stay is judged within this distance. */
const DWELL_TRAIL_RADIUS_M = 40;
/** Coarse position checks are rounded to about 100 m, so they need more room. */
const DWELL_SAMPLE_RADIUS_M = 150;

/** A stretch inside a session where you stayed in one spot (maybe you forgot to Pause). */
export interface SunlightDwell extends SunlightRange {
  lat: number;
  lng: number;
  /** A saved place within reach of where you stayed, if any. */
  placeId?: string;
  /** You're still there: the session is running and nothing shows you left. */
  ongoing?: boolean;
}

/** A stay this close to a saved place's centre is named after it (the place's own radius plus some slack). */
const DWELL_PLACE_SLACK_M = 60;

interface DwellOptions {
  /** Since when Outside Mode has been following you, while it's on. */
  followedSince?: number;
  /** Places marked as counting as outside: staying there is sunlight, not a forgotten Pause. */
  outdoorPlaceIds?: string[];
}

/**
 * Where you stayed put during a session, from the Outside Mode trail (which only records a point after you
 * move) and the coarse position checks. A stay has to last {@link MIN_DWELL_MS}, and one covering all but a
 * couple of minutes of the session is left out (delete that session instead). `end` is the session's end
 * (or now while it runs).
 */
export function getSessionDwells(
  session: SunlightRange & { stretch?: { ongoing?: boolean } },
  trail: SunlightTrailPoint[],
  samples: SunlightPresenceSample[],
  places: SavedPlace[] = [],
  { followedSince, outdoorPlaceIds = [] }: DwellOptions = {},
): SunlightDwell[] {
  type Fix = SunlightTrailPoint & { radius: number };
  const fixes: Fix[] = trail
    .filter(point => point.ts >= session.start && point.ts <= session.end)
    .map(point => ({ ...point, radius: DWELL_TRAIL_RADIUS_M }));
  for (const sample of samples) {
    if (sample.placeId != null || sample.lat == null || sample.lng == null) continue;
    if (sample.ts < session.start || sample.ts > session.end) continue;
    fixes.push({ ts: sample.ts, lat: sample.lat, lng: sample.lng, radius: DWELL_SAMPLE_RADIUS_M });
  }
  fixes.sort((a, b) => a.ts - b.ts);

  const dwells: SunlightDwell[] = [];
  let index = 0;
  while (index < fixes.length) {
    const anchor = fixes[index];
    const isNear = (fix: Fix | undefined) =>
      fix != null && distanceMeters(anchor, fix) <= Math.max(anchor.radius, fix.radius);
    let next = index + 1;
    let lastNear = index;
    // A single fix away with the one after it back at the spot is a GPS jump, not leaving
    while (next < fixes.length && (isNear(fixes[next]) || isNear(fixes[next + 1]))) {
      if (isNear(fixes[next])) lastNear = next;
      next++;
    }
    // You left around the last fix still at the spot (the trail adds a point as you set off). With no later fix
    // away you stayed until the session ended only if Outside Mode was following: it would have seen you go.
    const followed = next >= fixes.length && followedSince != null && followedSince <= anchor.ts;
    const end = followed ? session.end : fixes[lastNear].ts;
    if (end - anchor.ts >= MIN_DWELL_MS && session.end - session.start - (end - anchor.ts) >= MIN_OUTDOOR_MS) {
      const near = places
        .map(place => ({ place, away: distanceMeters(place, anchor) }))
        .filter(({ place, away }) => away <= place.radiusM + DWELL_PLACE_SLACK_M)
        .sort((a, b) => a.away - b.away)[0]?.place;
      if (!near || !outdoorPlaceIds.includes(near.id)) {
        const ongoing = followed && session.stretch?.ongoing === true;
        dwells.push({ start: anchor.ts, end, lat: anchor.lat, lng: anchor.lng, placeId: near?.id, ongoing });
      }
    }
    index = next;
  }
  return dwells;
}
