import type { NameLink } from '../types/name-tracking';
import type { Person, SocialApp, SocialName } from '../types/person';
import type { SeenName } from '../types/seen-name';
import { resolveChat } from './name-tracking-utils';
import { isAppNotice } from './seen-name-utils';

/** One name read from chat apps, with every app it showed up in. */
export interface DetectedName {
  name: string;
  apps: SocialApp[];
  /** When it was last seen, in any app. */
  at: number;
  /** Who it is in People, when the name matches or was matched by hand. */
  person?: Person;
}

/** Every name detected, latest first. Names ignored or matched to a group are left out. */
export function buildDetectedNames(seen: SeenName[], links: NameLink[], people: Person[]): DetectedName[] {
  const rows = new Map<string, DetectedName>();
  for (const item of [...seen].sort((a, b) => b.at - a.at)) {
    if (isAppNotice(item.name)) continue;
    const key = item.name.trim().toLowerCase();
    const row = rows.get(key);
    if (row) {
      if (!row.apps.includes(item.app)) row.apps.push(item.app);
      continue;
    }
    const target = resolveChat(item.name, undefined, links, people);
    if (target && target.type !== 'person') continue;
    const person = target ? people.find(candidate => candidate.id === target.personId) : undefined;
    rows.set(key, { name: item.name, apps: [item.app], at: item.at, person });
  }
  return [...rows.values()];
}

/**
 * Writes an assigned name into the person's social rows, so their page shows it and its notifications count, and
 * takes it off anyone it was assigned to before. Returns only the people who changed.
 */
export function assignSocialName(people: Person[], personId: string, name: string, apps: SocialApp[]): Person[] {
  const key = name.trim().toLowerCase();
  const same = (social: SocialName) => social.name.trim().toLowerCase() === key;
  return people.flatMap(person => {
    const socials = person.socials ?? [];
    if (person.id !== personId) {
      const kept = socials.filter(social => !same(social));
      return kept.length === socials.length ? [] : [{ ...person, socials: kept }];
    }
    // Their own name or a nickname needs no row, unless someone else has that name too
    const shared = people.some(other => other.id !== personId && other.name.trim().toLowerCase() === key);
    if (!shared && [person.name, ...person.nicknames.split(',')].some(other => other.trim().toLowerCase() === key))
      return [];
    const added = apps.filter(app => !socials.some(social => social.app === app && same(social)));
    if (added.length === 0) return [];
    return [{ ...person, socials: [...socials, ...added.map(app => ({ app, name: name.trim() }))] }];
  });
}
