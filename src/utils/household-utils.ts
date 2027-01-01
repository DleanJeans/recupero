import type { SavedPlace } from '../types/cue';
import type { Person, PersonTie } from '../types/person';
import { ME_ID } from './people-map-utils';

type Resident = Pick<Person, 'id' | 'name' | 'placeId' | 'deceased'>;

/** Who lives at a place, yourself ("me") first. The deceased are left out. */
export function getResidentIds(placeId: string, people: readonly Resident[], self?: Pick<Person, 'placeId'>): string[] {
  return [
    ...(self?.placeId === placeId ? [ME_ID] : []),
    ...people.filter(person => person.placeId === placeId && !person.deceased).map(person => person.id),
  ];
}

/**
 * Who to offer for a place, most likely first: who lives there now, then their partners, parents, children and
 * siblings, then other ties of theirs, then everyone else. `nearIds` stand in for residents (the person whose home
 * it is). The deceased are only listed if they still live there, so they can be taken out.
 */
export function sortHouseholdChoices<T extends Resident>(
  people: readonly T[],
  ties: readonly PersonTie[],
  placeId: string,
  nearIds: readonly string[] = [],
): T[] {
  const residents = new Set([
    ...people.filter(person => person.placeId === placeId).map(person => person.id),
    ...nearIds.filter(Boolean),
  ]);
  const close = new Set<string>();
  const tied = new Set<string>();
  for (const tie of ties) {
    for (const [one, other] of [
      [tie.aId, tie.bId],
      [tie.bId, tie.aId],
    ]) {
      if (!residents.has(one)) continue;
      if (['partner', 'parent', 'sibling'].includes(tie.kind)) close.add(other);
      else if (tie.kind !== 'ex-partner') tied.add(other);
    }
  }
  const rank = (person: T) => {
    if (residents.has(person.id)) return 0;
    if (close.has(person.id)) return 1;
    return tied.has(person.id) ? 2 : 3;
  };
  return people
    .filter(person => !person.deceased || person.placeId === placeId)
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

/**
 * The people with their home changed: `lives` says who lives at the place and who doesn't; anyone not in it is left
 * alone. People it doesn't change stay the same object, so only the others sync.
 */
export function applyHousehold<T extends Pick<Person, 'id' | 'placeId'>>(
  people: T[],
  placeId: string,
  lives: ReadonlyMap<string, boolean>,
): T[] {
  return people.map(person => {
    const now = lives.get(person.id);
    if (now == null || now === (person.placeId === placeId)) return person;
    // Written empty instead of left out, so a copy from another device can't put the old home back
    return { ...person, placeId: now ? placeId : '' };
  });
}

/** "Ana, Ben and you live here", or undefined when nobody does. Long lists end in "+3". */
export function describeResidents(names: readonly string[], me: boolean, max = 3): string | undefined {
  const all = names.slice(0, max);
  const more = names.length - all.length;
  if (more > 0) return `${all.join(', ')} +${more}${me ? ' and you' : ''} live here`;
  const list = me ? [...all, 'you'] : all;
  if (list.length === 0) return undefined;
  if (list.length === 1) return me ? 'You live here' : `${list[0]} lives here`;
  return `${list.slice(0, -1).join(', ')} and ${list.at(-1)} live here`;
}

/** "Moves Ana from Old flat": what saving changes for picked people who already live somewhere else. */
export function describeMoves(
  picked: readonly { label: string; placeId?: string }[],
  placeId: string,
  places: readonly Pick<SavedPlace, 'id' | 'name'>[],
): string | undefined {
  const moves = picked.flatMap(({ label, placeId: from }) => {
    const old = from && from !== placeId ? places.find(place => place.id === from) : undefined;
    return old ? [`${label} from ${old.name}`] : [];
  });
  return moves.length ? `Moves ${moves.join(', ')}` : undefined;
}
