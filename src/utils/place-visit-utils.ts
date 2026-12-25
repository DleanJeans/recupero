import type { AutoLogPlaces, BehaviorEntry } from '../types/behavior';
import type { SavedPlace } from '../types/cue';
import { getLogEndTimestamp, hasTimedLogRange } from './log-utils';
import type { GeofenceWatch } from './reminder-utils';

const MS_PER_MINUTE = 60_000;
/** Still "there" after this long means the leave was never heard about: ask instead of counting on. */
export const PLACE_VISIT_MAX_MS = 24 * 60 * 60 * 1000;
/** A logged visit is kept this long, so Undo on its notification still finds the log. */
const LOGGED_VISIT_KEEP_MS = 24 * 60 * 60 * 1000;

export const MIN_STAY_OPTIONS = [5, 10, 20, 30] as const;
export const GAP_OPTIONS = [0, 5, 15, 30] as const;
export const DEFAULT_AUTO_LOG_PLACES: AutoLogPlaces = { placeIds: [], minStayMin: 10, gapMin: 15 };

/** One stay at a place, for one behaviour. */
export interface PlaceVisit {
  id: string;
  behaviorId: string;
  placeId: string;
  enteredAt: number;
  leftAt?: number;
  /** The leave was noticed late (no geofence event), so its time is a guess and gets confirmed. */
  unsure?: true;
  /** Ended by hand: no waiting for a quick return. */
  closed?: true;
  /** What the user chose for this visit. */
  answer?: 'log' | 'skip';
  /** Set once it was logged. */
  logId?: string;
}

/**
 * waiting: there, but not long enough yet. counting: will be logged. skipped: there, not to be logged.
 * away: left, may still come back. asking: needs an answer. log / undo / drop: what to do with it now. logged: done.
 */
export type PlaceVisitStatus =
  | 'waiting'
  | 'counting'
  | 'skipped'
  | 'away'
  | 'asking'
  | 'log'
  | 'logged'
  | 'undo'
  | 'drop';

type Config = Pick<AutoLogPlaces, 'minStayMin' | 'gapMin' | 'ask'>;

const stayedLongEnough = (visit: PlaceVisit, config: Config, until: number) =>
  until - visit.enteredAt >= config.minStayMin * MS_PER_MINUTE;

export function getPlaceVisitStatus(visit: PlaceVisit, config: Config, now: number): PlaceVisitStatus {
  if (visit.logId) {
    if (visit.answer === 'skip') return 'undo';
    return now - (visit.leftAt ?? now) > LOGGED_VISIT_KEEP_MS ? 'drop' : 'logged';
  }
  if (visit.leftAt == null) {
    if (visit.answer === 'skip') return 'skipped';
    return stayedLongEnough(visit, config, now) ? 'counting' : 'waiting';
  }
  if (!visit.closed && now - visit.leftAt < config.gapMin * MS_PER_MINUTE) return 'away';
  // Ended by hand: logged however short it was.
  if (visit.closed && visit.answer === 'log') return 'log';
  if (visit.answer === 'skip' || !stayedLongEnough(visit, config, visit.leftAt)) return 'drop';
  if ((config.ask || visit.unsure) && visit.answer !== 'log') return 'asking';
  return 'log';
}

/** Behaviours that log time at `placeId`. */
const getBehaviorsForPlace = (behaviors: ReadonlyArray<BehaviorEntry>, placeId: string) =>
  behaviors.filter(behavior => behavior.archivedAt == null && behavior.autoLogPlaces?.placeIds.includes(placeId));

/**
 * Arriving: carries on a visit left only a moment ago, else starts a new one for each behaviour of the place.
 * `resumeOnly` (the phone was found there, without an arrive event) never starts one.
 */
export function enterPlace(
  visits: PlaceVisit[],
  behaviors: ReadonlyArray<BehaviorEntry>,
  placeId: string,
  now: number,
  { resumeOnly = false }: { resumeOnly?: boolean } = {},
): PlaceVisit[] {
  return getBehaviorsForPlace(behaviors, placeId).reduce((current, behavior) => {
    const gapMs = (behavior.autoLogPlaces?.gapMin ?? 0) * MS_PER_MINUTE;
    const mine = (visit: PlaceVisit) => visit.behaviorId === behavior.id && visit.placeId === placeId && !visit.logId;
    if (current.some(visit => mine(visit) && visit.leftAt == null)) return current;
    const paused = current.find(
      visit => mine(visit) && !visit.closed && visit.leftAt != null && now - visit.leftAt < gapMs,
    );
    if (paused) {
      return current.map(visit => (visit === paused ? { ...visit, leftAt: undefined, unsure: undefined } : visit));
    }
    if (resumeOnly) return current;
    return [...current, { id: `${behavior.id}:${now}`, behaviorId: behavior.id, placeId, enteredAt: now }];
  }, visits);
}

/** Leaving, from a geofence event (`unsure` false) or because the phone was found elsewhere (`unsure` true). */
export function leavePlace(visits: PlaceVisit[], placeId: string, now: number, unsure = false): PlaceVisit[] {
  if (!visits.some(visit => visit.placeId === placeId && (visit.leftAt == null || visit.unsure))) return visits;
  return visits.map(visit => {
    if (visit.placeId !== placeId) return visit;
    if (visit.leftAt == null) return { ...visit, leftAt: now, ...(unsure ? { unsure: true as const } : {}) };
    // The event confirms a leave the position check saw first.
    return visit.unsure && !unsure && !visit.logId ? { ...visit, unsure: undefined } : visit;
  });
}

/** Visits nobody heard the end of are closed at the limit and asked about. */
export function closeStaleVisits(visits: PlaceVisit[], now: number): PlaceVisit[] {
  if (!visits.some(visit => visit.leftAt == null && now - visit.enteredAt > PLACE_VISIT_MAX_MS)) return visits;
  return visits.map(visit =>
    visit.leftAt == null && now - visit.enteredAt > PLACE_VISIT_MAX_MS
      ? { ...visit, leftAt: visit.enteredAt + PLACE_VISIT_MAX_MS, unsure: true }
      : visit,
  );
}

/** Whether this time is already covered by a log of the behaviour, e.g. a timer run by hand while there. */
export function isVisitAlreadyLogged(visit: PlaceVisit, behavior: Pick<BehaviorEntry, 'logs'>): boolean {
  const { enteredAt, leftAt } = visit;
  if (leftAt == null) return false;
  return behavior.logs.some(
    log => hasTimedLogRange(log) && log.timestamp < leftAt && getLogEndTimestamp(log) > enteredAt,
  );
}

/** Arrive/leave geofences for every place a behaviour auto-logs, sorted for a stable signature. */
export function getAutoLogPlaceWatches(behaviors: ReadonlyArray<BehaviorEntry>): GeofenceWatch[] {
  const placeIds = new Set(
    behaviors.flatMap(behavior => (behavior.archivedAt == null ? (behavior.autoLogPlaces?.placeIds ?? []) : [])),
  );
  return [...placeIds].sort().map(placeId => ({ placeId, enter: true, exit: true }));
}

export type PlaceVisitNotificationKind = 'started' | 'logged' | 'ask';

/** The notification each visit is due, and when. Scheduled ahead, since nothing runs while the app is closed. */
export function getPlaceVisitNotifications(
  visits: ReadonlyArray<PlaceVisit>,
  behaviors: ReadonlyArray<BehaviorEntry>,
): { visit: PlaceVisit; kind: PlaceVisitNotificationKind; at: number }[] {
  return visits.flatMap<{ visit: PlaceVisit; kind: PlaceVisitNotificationKind; at: number }>(visit => {
    const config = behaviors.find(behavior => behavior.id === visit.behaviorId)?.autoLogPlaces;
    if (!config || visit.answer || visit.logId || visit.closed) return [];
    if (visit.leftAt == null) {
      return [{ visit, kind: 'started' as const, at: visit.enteredAt + config.minStayMin * MS_PER_MINUTE }];
    }
    if (!stayedLongEnough(visit, config, visit.leftAt)) return [];
    const kind = config.ask || visit.unsure ? ('ask' as const) : ('logged' as const);
    return [{ visit, kind, at: visit.leftAt + config.gapMin * MS_PER_MINUTE }];
  });
}

/** Unlogged visits with what the pill and the question card show. Skips deleted, archived and hidden behaviours. */
export function listPlaceVisits(
  visits: ReadonlyArray<PlaceVisit>,
  behaviors: ReadonlyArray<BehaviorEntry>,
  places: ReadonlyArray<SavedPlace>,
  now: number,
  hidePrivate = false,
): {
  visit: PlaceVisit;
  behavior: BehaviorEntry;
  config: AutoLogPlaces;
  place: SavedPlace;
  status: PlaceVisitStatus;
}[] {
  return visits.flatMap(visit => {
    if (visit.logId) return [];
    const behavior = behaviors.find(candidate => candidate.id === visit.behaviorId);
    const place = places.find(candidate => candidate.id === visit.placeId);
    const config = behavior?.autoLogPlaces;
    if (!behavior || !config || !place || behavior.archivedAt != null || (hidePrivate && behavior.private)) return [];
    return [{ visit, behavior, config, place, status: getPlaceVisitStatus(visit, config, now) }];
  });
}

/** Second line of the pill: what happens next with this stay. */
export function getPlaceVisitHint(
  visit: PlaceVisit,
  config: Config,
  placeName: string,
  status: PlaceVisitStatus,
  now: number,
): string {
  if (status === 'waiting') return `Logs after ${config.minStayMin} min here`;
  if (status === 'away' && visit.leftAt != null) {
    return `Away ${Math.floor((now - visit.leftAt) / MS_PER_MINUTE)} min, ends after ${config.gapMin}`;
  }
  return placeName;
}
