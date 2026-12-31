import type { NameMark } from '../types/name-tracking';
import type { Person, SocialApp } from '../types/person';
import type { SeenName, SeenNumber } from '../types/seen-name';
import type { ChatEvent } from './people-utils';
import { getOtherNames, SOCIAL_APPS } from './social-name-utils';

const MAX_PER_APP = 300;

const getAppByPackage = (packageName: string) =>
  SOCIAL_APPS.find(app => app.packages?.includes(packageName))?.id as SocialApp | undefined;

const key = (name: string) => name.trim().toLowerCase();

/** Drops the unread count a notification adds to its title ("Sam (3 messages)"), and Telegram's "Group: Sam". */
export function cleanNotificationTitle(title: string): string {
  return title.replace(/\s*\(\d+[^()]*\)\s*(:.*)?$/, '').trim();
}

/** Titles that say what happened instead of who it is from, mostly Messenger's. */
const NOTICE_TITLES = [
  /^missed (audio |video |voice |group )?(video chat|call)s?\b/i,
  /^(incoming|ongoing) (audio |video |voice )?call\b/i,
  /^messenger (audio|video|voice)? ?(call|chat)\b/i,
  /^your (photo|video|message|file|voice message|audio|sticker|gif|attachment)s? (is|are|was|were|has|have|did|could)/i,
  /^(sending|uploading) (your )?(photo|video|file|message|audio)s?\b/i,
  /^chat heads? (is |are )?active\b/i,
];

/** Whether a title is one of the app's own notices rather than someone's name. */
export const isAppNotice = (title: string) => NOTICE_TITLES.some(notice => notice.test(title.trim()));

/** Instagram titles a notification "your.username: Sender": your own account is no part of the sender's name. */
const dropOwnAccount = (app: SocialApp, name: string) =>
  app === 'instagram' ? name.replace(/^[a-z0-9._]{1,30}:\s+/, '') : name;

/** Adds what was just read to the kept list: one entry per app and name, the latest first. */
export function mergeSeenNames(kept: SeenName[], marks: NameMark[], events: ChatEvent[]): SeenName[] {
  const read: SeenName[] = [];
  for (const mark of marks) {
    const app = getAppByPackage(mark.packageName);
    // A group is not a person
    if (app && mark.name && !mark.group) read.push({ app, name: mark.name, at: mark.timestamp, source: 'screen' });
  }
  for (const event of events) {
    const app = getAppByPackage(event.packageName);
    const name = app && dropOwnAccount(app, cleanNotificationTitle(event.title));
    // Apps also post notices under their own name
    if (!app || !name || key(name) === app) continue;
    read.push({ app, name, at: event.timestamp, source: 'notification' });
  }
  const byId = new Map<string, SeenName>();
  let changed = false;
  // What was kept before the account was cut off is cleaned here too
  for (const seen of [...kept, ...read]) {
    // Notices kept before they were told apart from names are dropped here
    if (isAppNotice(seen.name)) {
      if (kept.includes(seen)) changed = true;
      continue;
    }
    const name = dropOwnAccount(seen.app, seen.name);
    const id = `${seen.app}:${key(name)}`;
    const old = byId.get(id);
    if (old && old.at >= seen.at) continue;
    byId.set(id, name === seen.name ? seen : { ...seen, name });
    // A kept entry that was read before and needs no cleaning changes nothing
    if (!kept.includes(seen) || name !== seen.name) changed = true;
  }
  if (!changed) return kept;
  const counts = new Map<SocialApp, number>();
  return [...byId.values()]
    .sort((a, b) => b.at - a.at)
    .filter(seen => {
      const count = (counts.get(seen.app) ?? 0) + 1;
      counts.set(seen.app, count);
      return count <= MAX_PER_APP;
    });
}

/** The latest number per name. */
export function mergeSeenNumbers(kept: SeenNumber[], read: SeenNumber[]): SeenNumber[] {
  const byName = new Map(kept.map(item => [key(item.name), item]));
  let changed = false;
  for (const item of read) {
    const old = byName.get(key(item.name));
    if (old && old.at >= item.at) continue;
    byName.set(key(item.name), item);
    changed = true;
  }
  return changed ? [...byName.values()].sort((a, b) => b.at - a.at).slice(0, MAX_PER_APP) : kept;
}

/** The names to offer for one app: not those that already belong to someone else. */
export function getNameChoices(
  seen: SeenName[],
  app: SocialApp,
  people: Person[],
  personId: string | undefined,
): SeenName[] {
  const taken = new Set(
    people.filter(person => person.id !== personId).flatMap(person => [person.name, ...getOtherNames(person)].map(key)),
  );
  return seen.filter(item => item.app === app && !taken.has(key(item.name)));
}

/** The number of a WhatsApp name: read from its contact info, or the name itself for someone not in your contacts. */
export function getNumberFor(name: string, numbers: SeenNumber[]): string | undefined {
  const read = numbers.find(item => key(item.name) === key(name));
  if (read) return read.phone;
  return /^\+[\d\s().-]{7,}$/.test(name.trim()) ? name.trim() : undefined;
}
