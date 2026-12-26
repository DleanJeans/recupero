import type { NeedConfig, NeedId, NeedPause, NeedPausedRange } from '../types/need';
import { distanceMeters, type GeoPoint } from './geofence-utils';
import type { ReminderGeofenceRegion } from './reminder-utils';

/** Radius of the pin dropped by "Until I leave here". */
export const NEED_PAUSE_PIN_RADIUS_M = 100;
/** A fix vaguer than this can't end a pause unless it is clearly outside or inside anyway. */
const MAX_FIX_ACCURACY_M = 100;
const MAX_PAUSED_RANGES = 200;
const DEFAULT_RESUME_HOUR = 8;

const REGION_PREFIX = 'need-pause:';
const HOME_REGION = `${REGION_PREFIX}home`;

type PausableConfig = Pick<NeedConfig, 'pause' | 'pausedRanges'>;

/** The pause in effect at `now`, if any. One whose time has run out has resumed by itself. */
export function getActiveNeedPause(config: PausableConfig, now: number): NeedPause | undefined {
  const { pause } = config;
  if (!pause || pause.start > now) return undefined;
  return pause.until == null || now < pause.until ? pause : undefined;
}

/** Every stretch the need was paused, oldest first; an open-ended pause runs on forever. */
export function getNeedPausedRanges(config: PausableConfig): readonly NeedPausedRange[] {
  const past = config.pausedRanges ?? [];
  if (!config.pause) return past;
  return [...past, { start: config.pause.start, end: config.pause.until ?? Number.POSITIVE_INFINITY }];
}

/** Time between `from` and `to` spent paused. Ranges never overlap: a need has one pause at a time. */
export function getPausedMs(ranges: readonly NeedPausedRange[], from: number, to: number): number {
  let total = 0;
  for (const range of ranges) total += Math.max(0, Math.min(to, range.end) - Math.max(from, range.start));
  return total;
}

/** Start of a window that holds `activeMs` of unpaused time before `now`, so a long pause doesn't lose the level. */
export function getActiveWindowStart(ranges: readonly NeedPausedRange[], activeMs: number, now: number): number {
  let since = now - activeMs;
  for (let i = ranges.length - 1; i >= 0; i--) {
    const start = Math.min(ranges[i].start, now);
    const end = Math.min(ranges[i].end, now);
    if (end > since) since -= end - start;
  }
  return since;
}

/** Ends the need's pause at `now` (or when it ran out) and keeps it as a past range. */
export function endNeedPause<T extends PausableConfig>(config: T, now: number): T {
  const { pause } = config;
  if (!pause) return config;
  const end = Math.max(pause.start, Math.min(now, pause.until ?? now));
  return {
    ...config,
    pause: undefined,
    pausedRanges: [...(config.pausedRanges ?? []), { start: pause.start, end }].slice(-MAX_PAUSED_RANGES),
  };
}

/** Pauses the need from `now`, closing a pause already in effect. */
export function startNeedPause<T extends PausableConfig>(config: T, pause: Omit<NeedPause, 'start'>, now: number): T {
  return { ...endNeedPause(config, now), pause: { ...pause, start: now } };
}

/** "Until tomorrow, 8:00 AM": where the time choice starts. */
export function getDefaultNeedPauseUntil(now: number): number {
  const date = new Date(now);
  date.setDate(date.getDate() + 1);
  date.setHours(DEFAULT_RESUME_HOUR, 0, 0, 0);
  return date.getTime();
}

/** "Paused until you're home", "Paused until 8:00 AM", "Paused until Dec 26, 8:00 AM". */
export function formatNeedPause(
  pause: NeedPause,
  now: number,
  formatClock: (ts: number) => string,
  formatDay: (ts: number) => string,
): string {
  if (pause.pin) return 'Paused until you leave here';
  if (pause.home) return "Paused until you're home";
  if (pause.until == null) return 'Paused';
  const day = new Date(now);
  day.setHours(24, 0, 0, 0);
  const tomorrowEnd = new Date(day);
  tomorrowEnd.setHours(24, 0, 0, 0);
  const clock = formatClock(pause.until);
  if (pause.until < day.getTime()) return `Paused until ${clock}`;
  if (pause.until < tomorrowEnd.getTime()) return `Paused until tomorrow, ${clock}`;
  return `Paused until ${formatDay(pause.until)}, ${clock}`;
}

export interface HomePoint extends GeoPoint {
  radiusM: number;
}

/** A location reading too rough to trust for where you are. */
export function isVagueFix(accuracyM: number | null | undefined): accuracyM is number {
  return accuracyM != null && accuracyM > MAX_FIX_ACCURACY_M;
}

/** Whether a position ends the pause: outside the pin, or inside Home. */
export function isNeedPauseOver(
  pause: NeedPause,
  point: GeoPoint,
  accuracyM: number | null | undefined,
  home: HomePoint | undefined,
): boolean {
  const vague = isVagueFix(accuracyM);
  if (pause.pin) {
    const distance = distanceMeters(pause.pin, point);
    return distance > NEED_PAUSE_PIN_RADIUS_M + (vague ? accuracyM : 0);
  }
  if (pause.home && home) return !vague && distanceMeters(home, point) <= home.radiusM;
  return false;
}

/** Geofences that end pauses with the app closed: one around each pin, and Home when a pause waits for it. */
export function getNeedPauseGeofenceRegions(
  configs: Readonly<Record<NeedId, PausableConfig>>,
  home: HomePoint | undefined,
  now: number,
): ReminderGeofenceRegion[] {
  const regions: ReminderGeofenceRegion[] = [];
  let waitsForHome = false;
  for (const [needId, config] of Object.entries(configs)) {
    const pause = getActiveNeedPause(config, now);
    if (pause?.home) waitsForHome = true;
    if (!pause?.pin) continue;
    regions.push({
      identifier: `${REGION_PREFIX}pin:${needId}`,
      latitude: pause.pin.lat,
      longitude: pause.pin.lng,
      radius: NEED_PAUSE_PIN_RADIUS_M,
      notifyOnEnter: false,
      notifyOnExit: true,
    });
  }
  if (waitsForHome && home) {
    regions.push({
      identifier: HOME_REGION,
      latitude: home.lat,
      longitude: home.lng,
      radius: home.radiusM,
      notifyOnEnter: true,
      notifyOnExit: false,
    });
  }
  return regions;
}

export function isNeedPauseRegion(identifier: string): boolean {
  return identifier.startsWith(REGION_PREFIX);
}

/** The needs whose pause this geofence event ends. */
export function getNeedsResumedByRegion(
  configs: Readonly<Record<NeedId, PausableConfig>>,
  identifier: string,
  direction: 'enter' | 'exit',
  now: number,
): NeedId[] {
  return Object.keys(configs).filter(needId => {
    const pause = getActiveNeedPause(configs[needId], now);
    if (!pause) return false;
    if (identifier === HOME_REGION) return direction === 'enter' && pause.home === true;
    return direction === 'exit' && pause.pin != null && identifier === `${REGION_PREFIX}pin:${needId}`;
  });
}

/** Lowest level first, with paused needs at the end like the needs panel. */
export function comparePausedLast(
  a: { level?: number; pause?: unknown },
  b: { level?: number; pause?: unknown },
): number {
  return Number(a.pause != null) - Number(b.pause != null) || (a.level ?? 100) - (b.level ?? 100);
}
