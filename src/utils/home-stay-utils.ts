import type { SavedPlace } from '../types/cue';
import type { NeedConfig, NeedId, NeedPausedRange } from '../types/need';
import type { Person } from '../types/person';
import { getNeedPausedRanges } from './need-pause-utils';
import { clampLevel, compareNeedEvents, type NeedEvent, type NeedRefillEntry } from './need-utils';
import type { SunlightPlaceStay } from './sunlight-timeline-utils';
import { subtractSunlightRanges } from './sunlight-utils';

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;

/** Hours at someone's home that take Social from 0% to 100%. Slower than a contact, which is logged on top. */
export const HOME_STAY_FULL_MINUTES = 8 * 60;
/** Time before this feature (REC-175) doesn't count, so Social and health from before it stay as they were. */
export const HOME_STAY_SINCE = Date.UTC(2027, 0, 1, 7);

/** Time spent at a place where someone you know lives. */
export interface HomeStay {
  placeId: string;
  placeName: string;
  start: number;
  /** When you left, or now while you're there. */
  end: number;
  ongoing: boolean;
}

/** The places where someone in your people list lives. Your own profile isn't in that list, and the deceased don't count. */
export function getPeopleHomeIds(people: readonly Pick<Person, 'placeId' | 'deceased'>[]): Set<string> {
  return new Set(people.flatMap(person => (person.placeId && !person.deceased ? [person.placeId] : [])));
}

/** Your stays at people's homes, from all your stays at saved places. */
export function getHomeStays(
  stays: readonly SunlightPlaceStay[],
  people: readonly Pick<Person, 'placeId' | 'deceased'>[],
  places: readonly Pick<SavedPlace, 'id' | 'name'>[],
  since = HOME_STAY_SINCE,
): HomeStay[] {
  const homeIds = getPeopleHomeIds(people);
  const names = new Map(places.map(place => [place.id, place.name]));
  return stays.flatMap(({ placeId, start, end, ongoing }) => {
    const placeName = names.get(placeId);
    if (!homeIds.has(placeId) || placeName == null || end <= since) return [];
    return [{ placeId, placeName, start: Math.max(start, since), end, ongoing }];
  });
}

/** Points a stay this long adds. */
export const getHomeStayAmount = (ms: number) => (ms / MS_PER_MINUTE / HOME_STAY_FULL_MINUTES) * 100;

/**
 * The refills stays give, one per hour, so a long stay climbs along the way instead of all at the end. A check-in (or
 * anything else that sets the level) starts a new piece: what you felt then already has the time before it in it.
 * Nothing is added while the need is paused.
 */
export function getHomeStayEvents(
  stays: readonly HomeStay[],
  others: readonly NeedEvent[],
  since: number,
  paused: readonly NeedPausedRange[] = [],
): NeedEvent[] {
  const resets = others.filter(event => event.kind !== 'add').map(event => event.ts);
  return stays.flatMap(stay => {
    const cuts = resets
      .filter(ts => ts > stay.start && ts < stay.end)
      // Events are ordered by the minute, so the piece before has to end in an earlier one
      .map(ts => ({ start: Math.floor(ts / MS_PER_MINUTE) * MS_PER_MINUTE - 1, end: ts }));
    const pieces = subtractSunlightRanges([{ start: stay.start, end: stay.end }], [...cuts, ...paused]);
    return pieces.flatMap(piece => {
      const events: NeedEvent[] = [];
      for (let start = piece.start; start < piece.end; start += MS_PER_HOUR) {
        const end = Math.min(piece.end, start + MS_PER_HOUR);
        if (end < since) continue;
        events.push({
          ts: end,
          kind: 'add',
          amount: getHomeStayAmount(end - start),
          startTs: start,
          stay: stay.placeId,
        });
      }
      return events;
    });
  });
}

/** Stays shorter than this aren't worth a row. */
const MIN_LISTED_MS = 5 * MS_PER_MINUTE;

/** The stays as rows of the need's log list, "+25%" each. Coming right back (a GPS blip) carries on the same row. */
export function getHomeStayEntries(stays: readonly HomeStay[]): NeedRefillEntry[] {
  const merged: HomeStay[] = [];
  for (const stay of stays) {
    const last = merged.at(-1);
    if (last?.placeId === stay.placeId && stay.start - last.end < MIN_LISTED_MS)
      merged[merged.length - 1] = { ...stay, start: last.start };
    else merged.push(stay);
  }
  return merged
    .filter(stay => stay.end - stay.start >= MIN_LISTED_MS)
    .map(({ placeId, placeName, start, end }) => ({
      logId: `stay:${placeId}:${start}`,
      placeName,
      ts: end,
      startTs: start,
      endTs: end,
      amountLabel: `+${Math.round(clampLevel(getHomeStayAmount(end - start)))}%`,
    }));
}

/** A need's events with the time at people's homes added. Only Social has any. */
export function withHomeStays(
  needId: NeedId,
  config: Pick<NeedConfig, 'pause' | 'pausedRanges'>,
  events: NeedEvent[],
  stays: readonly HomeStay[],
  since: number,
): NeedEvent[] {
  if (needId !== 'social' || stays.length === 0) return events;
  return [...events, ...getHomeStayEvents(stays, events, since, getNeedPausedRanges(config))].sort(compareNeedEvents);
}

let readStays: (now: number) => HomeStay[] = () => [];

/** The needs store can't import the people store (it imports the needs store), so home-stay-source.ts registers here. */
export function registerHomeStayReader(reader: (now: number) => HomeStay[]): void {
  readStays = reader;
}

/** Your stays at people's homes up to `now`. */
export const readHomeStays = (now: number): HomeStay[] => readStays(now);
