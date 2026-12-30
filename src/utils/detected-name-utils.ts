import type { NameLink } from '../types/name-tracking';
import type { Person, SocialApp } from '../types/person';
import type { SeenName } from '../types/seen-name';
import { resolveChat } from './name-tracking-utils';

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
