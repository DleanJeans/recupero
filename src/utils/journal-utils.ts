import type { JournalPage } from '../types/journal';
import { addDaysToDateString } from './date-utils';
import {
  countJournalWords,
  findJournalLinks,
  type JournalNameOf,
  mergeJournalText,
  plainJournalLine,
  toPortableMarkdown,
} from './journal-text-utils';

export const DEFAULT_JOURNAL_GOAL = 750;
/** Words for the first star; a day with this many also keeps the days in a row going. */
export const JOURNAL_FIRST_STAR_WORDS = 100;
export const MIN_JOURNAL_GOAL = 100;
export const MAX_JOURNAL_GOAL = 10_000;
/** A longer pause between two edits doesn't count as writing time. */
export const WRITING_PAUSE_MS = 30_000;
/** Away this long, a journal left open moves on to the new day when the app comes back. */
export const JOURNAL_LONG_PAUSE_MS = 30 * 60_000;

/**
 * The day a journal left open should show when the app comes back, or undefined to stay: it stays on a day picked on
 * purpose, and after a short pause, so writing past the day cutoff isn't cut in two.
 */
export function getResumedJournalDay(
  openedOn: string,
  pickedDate: string | undefined,
  today: string,
  awayMs: number,
): string | undefined {
  const onOpenDay = pickedDate == null || pickedDate === openedOn;
  return onOpenDay && today !== openedOn && awayMs >= JOURNAL_LONG_PAUSE_MS ? today : undefined;
}

export function normalizeJournalGoal(goal: number): number {
  if (!Number.isFinite(goal)) return DEFAULT_JOURNAL_GOAL;
  return Math.min(MAX_JOURNAL_GOAL, Math.max(MIN_JOURNAL_GOAL, Math.round(goal)));
}

export type JournalWords = Pick<JournalPage, 'id' | 'words'>;

export function getJournalPage<T extends { id: string }>(pages: ReadonlyArray<T>, date: string): T | undefined {
  // Today's page is nearly always the last one
  for (let i = pages.length - 1; i >= 0; i--) if (pages[i].id === date) return pages[i];
  return undefined;
}

/** A day's words against the goal, as the sidebar's Journal entry shows it. */
export function formatJournalProgress(words: number, goal: number): string {
  return `${words} / ${goal} words`;
}

/** 0 to 2: one star at 100 words, the second at the goal. */
export function getJournalStars(words: number, goal: number): 0 | 1 | 2 {
  return words >= goal ? 2 : words >= JOURNAL_FIRST_STAR_WORDS ? 1 : 0;
}

/** Days in a row with at least 100 words, up to today. A day still short today doesn't break the run yet. */
export function getJournalStreak(pages: ReadonlyArray<JournalWords>, today: string): number {
  const good = new Set(pages.filter(page => page.words >= JOURNAL_FIRST_STAR_WORDS).map(page => page.id));
  let date = good.has(today) ? today : addDaysToDateString(today, -1);
  let days = 0;
  while (good.has(date)) {
    days++;
    date = addDaysToDateString(date, -1);
  }
  return days;
}

export interface JournalDay {
  date: string;
  words: number;
}

/** The `count` days ending on `lastDate`, oldest first. */
export function getJournalDays(pages: ReadonlyArray<JournalWords>, lastDate: string, count: number): JournalDay[] {
  const words = new Map(pages.map(page => [page.id, page.words]));
  return Array.from({ length: count }, (_, i) => {
    const date = addDaysToDateString(lastDate, i - count + 1);
    return { date, words: words.get(date) ?? 0 };
  });
}

/** The page after an edit. Every page is built with its fields in this order, so two devices write the same text. */
export function editJournalPage(
  previous: JournalPage | undefined,
  date: string,
  text: string,
  now: number,
  sinceLastEditMs: number,
): JournalPage {
  const writing = sinceLastEditMs > 0 && sinceLastEditMs <= WRITING_PAUSE_MS ? sinceLastEditMs : 0;
  return {
    id: date,
    text,
    words: countJournalWords(text),
    writingMs: (previous?.writingMs ?? 0) + writing,
    startedAt: previous?.startedAt ?? now,
    updatedAt: now,
  };
}

/** The page to keep when two devices changed it before syncing. Gives the same page whichever device merges. */
export function mergeJournalPages(one: JournalPage, two: JournalPage): JournalPage {
  const oneFirst = one.startedAt !== two.startedAt ? one.startedAt < two.startedAt : one.text <= two.text;
  const [first, second] = oneFirst ? [one, two] : [two, one];
  const text = mergeJournalText(first.text, second.text);
  return {
    id: first.id,
    text,
    words: countJournalWords(text),
    writingMs: Math.max(first.writingMs, second.writingMs),
    startedAt: Math.min(first.startedAt, second.startedAt),
    updatedAt: Math.max(first.updatedAt, second.updatedAt),
  };
}

export interface JournalMention {
  date: string;
  /** The line, without its Markdown marks. */
  snippet: string;
}

/** Lines that link to a person, newest day first. */
export function getPersonMentions(
  pages: ReadonlyArray<JournalPage>,
  personId: string,
  nameOf?: JournalNameOf,
): JournalMention[] {
  const needle = `recupero://person/${personId}`;
  const linked = (text: string) =>
    text.includes(needle) && findJournalLinks(text).some(link => link.type === 'person' && link.id === personId);
  return pages
    .filter(page => linked(page.text))
    .sort((a, b) => b.id.localeCompare(a.id))
    .flatMap(page =>
      page.text
        .split('\n')
        .filter(linked)
        .map(line => ({ date: page.id, snippet: plainJournalLine(line, nameOf) })),
    );
}

/** Ids of the tasks linked anywhere in the journal. */
export function getJournalTaskIds(pages: ReadonlyArray<JournalPage>): Set<string> {
  const ids = new Set<string>();
  for (const page of pages) {
    if (!page.text.includes('recupero://task/')) continue;
    for (const link of findJournalLinks(page.text)) if (link.type === 'task') ids.add(link.id);
  }
  return ids;
}

/** Every page in one Markdown text, newest day first, with links written as plain names. */
export function buildJournalMarkdown(pages: ReadonlyArray<JournalPage>, nameOf?: JournalNameOf): string {
  return [...pages]
    .filter(page => page.text.trim())
    .sort((a, b) => b.id.localeCompare(a.id))
    .map(page => `# ${page.id}\n\n${toPortableMarkdown(page.text, nameOf).trim()}\n`)
    .join('\n');
}
