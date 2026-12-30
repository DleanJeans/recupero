import { format, parseISO } from 'date-fns';
import type { PatchNotesDay, PatchNotesItem } from '../data/patch-notes';

export function formatPatchNotesDate(date: string): string {
  return format(parseISO(date), 'EEE, MMM d, yyyy');
}

export function patchNotesItemText(item: PatchNotesItem): string {
  return typeof item === 'string' ? item : item.text;
}

/** Ticket code(s) that never wrap at their hyphen (a word joiner follows each one). */
export function formatPatchNotesTicket(ticket: string): string {
  return ticket.replace(/-/g, '-\u2060');
}

/** Hash of the owner's sign-in email, so the address itself isn't in the public repo. */
const OWNER_EMAIL_HASH = 0x1d5c8e83;

/** Ticket codes are only shown to the owner: the tickets are private. */
export function isPatchNotesOwner(email: string | null | undefined): boolean {
  if (!email) return false;
  let hash = 0x811c9dc5;
  for (const char of email.trim().toLowerCase()) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193) >>> 0;
  return hash === OWNER_EMAIL_HASH;
}

export function patchNotesTicketUrl(code: string): string {
  return `https://app.plane.so/lyricsionary/browse/${code}/`;
}

/** Splits text around the first occurrence of phrase. Returns null when the phrase is missing or empty. */
export function splitAtPhrase(text: string, phrase?: string): { before: string; match: string; after: string } | null {
  if (!phrase) return null;
  const index = text.indexOf(phrase);
  if (index < 0) return null;
  return { before: text.slice(0, index), match: phrase, after: text.slice(index + phrase.length) };
}

/**
 * Items the user has not seen yet. When nothing was recorded (first run with this feature), everything
 * older than the newest day counts as seen so only the latest changes carry the NEW tag.
 */
export function findNewPatchNotes(days: PatchNotesDay[], seen: string[] | null): string[] {
  const all = days.flatMap(day => day.items.map(patchNotesItemText));
  if (seen) return all.filter(text => !seen.includes(text));
  return (days[0]?.items ?? []).map(patchNotesItemText);
}

/** Web-only notes are hidden on mobile. Days left empty are dropped. */
export function filterPatchNotesForPlatform(days: PatchNotesDay[], isWeb: boolean): PatchNotesDay[] {
  if (isWeb) return days;
  return days
    .map(day => ({ ...day, items: day.items.filter(item => typeof item === 'string' || !item.web) }))
    .filter(day => day.items.length > 0);
}
