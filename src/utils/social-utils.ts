import type { JournalPage } from '../types/journal';
import type { ContactKind, Person, PersonContact } from '../types/person';
import type { JournalNameOf } from './journal-text-utils';
import { getPersonMentions, type JournalMention } from './journal-utils';
import { type ContactTone, getContactTone, getDaysSince, getLastContactTs, sortPeopleByContact } from './people-utils';

export interface PersonStatus {
  person: Person;
  /** Undefined = never. */
  last?: PersonContact;
  days?: number;
  tone: ContactTone;
}

/**
 * People split into who is due a message or call (longest ago first), who you are in touch with (latest first) and who
 * has died (by name), who is never due.
 */
export function getSocialSummary(
  people: Person[],
  contacts: PersonContact[],
  now: number,
): { reachOut: PersonStatus[]; inTouch: PersonStatus[]; deceased: Person[] } {
  const living = people.filter(person => !person.deceased);
  const statuses = sortPeopleByContact(living, contacts).map((person): PersonStatus => {
    const ts = getLastContactTs(person.id, contacts);
    const last = contacts.find(contact => contact.personId === person.id && contact.ts === ts);
    const days = ts == null ? undefined : getDaysSince(ts, now);
    return { person, last, days, tone: getContactTone(days, person.nudgeDays) };
  });
  const isDue = ({ tone }: PersonStatus) => tone === 'due' || tone === 'overdue' || tone === 'never';
  return {
    reachOut: statuses.filter(isDue),
    inTouch: statuses.filter(status => !isDue(status)).sort((a, b) => (b.last?.ts ?? 0) - (a.last?.ts ?? 0)),
    deceased: people.filter(person => person.deceased).sort((a, b) => a.name.localeCompare(b.name)),
  };
}

const LAST_CONTACT_VERBS: Record<ContactKind, string> = { 'in-person': 'Met', call: 'Called', message: 'Messaged' };

/** "Called 12 days ago", "Met today", "No contact yet". */
export function describeLastContact({ last, days }: PersonStatus): string {
  if (!last || days == null) return 'No contact yet';
  const ago = days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
  return `${LAST_CONTACT_VERBS[last.kind]} ${ago}`;
}

/** How much of the person's nudge days has passed, at least a sliver so the bar shows. */
export function getContactWaitPercent({ person, days }: PersonStatus): number {
  if (days == null) return 100;
  return Math.max(4, Math.min(100, Math.round((days / Math.max(1, person.nudgeDays)) * 100)));
}

/** Journal lines that link to anyone in the list, newest day first. */
export function getLatestPeopleMentions(
  pages: ReadonlyArray<JournalPage>,
  people: Person[],
  count: number,
  nameOf?: JournalNameOf,
): Array<JournalMention & { person: Person }> {
  return people
    .flatMap(person => getPersonMentions(pages, person.id, nameOf).map(mention => ({ ...mention, person })))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, count);
}
