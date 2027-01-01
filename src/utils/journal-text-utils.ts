import type { JournalLinkType } from '../types/journal';

/**
 * Text rules of the journal's Markdown. No imports from the app, because the editor page inside the phone's WebView is
 * built from this file too (scripts/build-journal-editor.mjs).
 */

export interface JournalLink {
  /** Where the link starts in the line. */
  at: number;
  length: number;
  label: string;
  type: JournalLinkType;
  id: string;
  /** The log a ticked behavior checkbox made, so unticking can remove it. */
  logId?: string;
  /** The small task tag at the end of a checkbox line, whose words are the line itself. */
  tag: boolean;
  /** A word of the writer's own linked to the item ("She"): it is shown as written, not as the item's name. */
  word?: true;
}

/** When and where a line was written. Kept at the end of the line, in a comment other Markdown apps don't show. */
export interface JournalStamp {
  /** When the line was started, in seconds since 1970. */
  at: number;
  place?: string;
}

const STAMP = /<!--at:(\d+)(?: ([^<>\n]*))?-->/g;
const MAX_PLACE_LENGTH = 40;
/** Lines written this many hours past midnight still belong to the day before. */
const NIGHT_HOURS = 6;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A place name without the characters that would break its comment or look like Markdown. */
export const cleanPlaceName = (name: string): string =>
  name
    .replace(/[<>[\]\n*_~`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_PLACE_LENGTH)
    .trim();

export function formatJournalStamp({ at, place }: JournalStamp): string {
  const name = place ? cleanPlaceName(place) : '';
  return `<!--at:${at}${name ? ` ${name}` : ''}-->`;
}

export function findJournalStamps(line: string): (JournalStamp & { index: number; length: number })[] {
  return [...line.matchAll(STAMP)].map(match => ({
    index: match.index,
    length: match[0].length,
    at: Number(match[1]),
    place: match[2] || undefined,
  }));
}

/** No extra space up to this long between two lines. */
const GAP_FREE_MINUTES = 5;
const GAP_STEP_PX = 7;
const GAP_MAX_PX = 48;

/** Extra space above a line, by how long after the line before it (times in seconds). Each doubling adds a step. */
export function journalGapPx(before: number | undefined, at: number): number {
  const minutes = before == null ? 0 : (at - before) / 60;
  if (minutes <= GAP_FREE_MINUTES) return 0;
  return Math.min(GAP_MAX_PX, Math.round(GAP_STEP_PX * Math.log2(minutes / GAP_FREE_MINUTES)));
}

export const stripJournalStamps = (text: string): string => text.replace(STAMP, '');

const clock = (date: Date) => ({
  time: `${date.getHours() % 12 || 12}:${String(date.getMinutes()).padStart(2, '0')}`,
  half: date.getHours() < 12 ? 'AM' : 'PM',
});

/** "9:47 AM", with the date in front when the line was written outside its page's day ("YYYY-MM-DD"). */
export function formatStampTime(at: number, pageDate = ''): string {
  const date = new Date(at * 1000);
  const { time, half } = clock(date);
  const [year, month, day] = pageDate.split('-').map(Number);
  const inDay =
    !day || (date >= new Date(year, month - 1, day) && date < new Date(year, month - 1, day + 1, NIGHT_HOURS));
  return `${inDay ? '' : `${MONTHS[date.getMonth()]} ${date.getDate()}, `}${time} ${half}`;
}

/** "8:12 – 8:15 AM", "11:50 AM – 12:05 PM", or one time when both are the same minute. */
export function formatStampRange(from: number, to: number, pageDate = ''): string {
  const start = formatStampTime(from, pageDate);
  const end = formatStampTime(to, pageDate);
  if (start === end) return start;
  const sameDay = new Date(from * 1000).toDateString() === new Date(to * 1000).toDateString();
  const sameHalf = start.slice(-2) === end.slice(-2);
  return `${sameDay && sameHalf ? start.slice(0, -3) : start} – ${sameDay ? end.replace(/^.*, /, '') : end}`;
}

/** Label of the link "Make it a task" puts at the end of a checkbox line. */
export const TASK_TAG = 'task';

const LINK = /\[([^\]\n]*)\]\(recupero:\/\/(task|behavior|person)\/([\w-]+)(?:\?([\w=&-]*))?\)/g;
/** The mark in a link's address that says its words are the writer's own. */
const WORD_PARAM = 'as';
/** A checkbox at the start of a line: "- [ ] ", "[x] " or just "[] ". */
export const BOX_PATTERN = /^(\s*)(?:[-*] )?\[([ xX]?)\] /;

export const journalRefKey = (type: JournalLinkType, id: string) => `${type}/${id}`;

export function formatJournalLink(
  type: JournalLinkType,
  id: string,
  label: string,
  logId?: string,
  word?: boolean,
): string {
  const params = [word ? WORD_PARAM : '', logId ? `log=${logId}` : ''].filter(Boolean).join('&');
  return `[${label.replace(/[[\]\n]/g, ' ').trim()}](recupero://${type}/${id}${params ? `?${params}` : ''})`;
}

export function findJournalLinks(text: string): JournalLink[] {
  return [...text.matchAll(LINK)].map(match => {
    const params = match[4]?.split('&') ?? [];
    const word = params.includes(WORD_PARAM);
    return {
      at: match.index,
      length: match[0].length,
      label: match[1],
      type: match[2] as JournalLinkType,
      id: match[3],
      logId: params.find(part => part.startsWith('log='))?.slice(4),
      tag: !word && match[2] === 'task' && match[1] === TASK_TAG,
      ...(word ? { word: true as const } : {}),
    };
  });
}

/** The task or behavior a checkbox line is tied to: the first one linked in it. */
export function getBoxLink(line: string): JournalLink | undefined {
  return BOX_PATTERN.test(line) ? findJournalLinks(line).find(link => link.type !== 'person') : undefined;
}

/** An item's name now, or undefined when it was deleted. */
export type JournalNameOf = (type: JournalLinkType, id: string) => string | undefined;

/** A link written as a name: the current one, else the one saved with the link. Task tags go, linked words stay. */
const writeName = (line: string, nameOf?: JournalNameOf) =>
  line.replace(LINK, (_match, label: string, type: JournalLinkType, id: string, params?: string) => {
    if (params?.split('&').includes(WORD_PARAM)) return label;
    return type === 'task' && label === TASK_TAG ? '' : (nameOf?.(type, id) ?? label);
  });

const PRONOUN = /(?<![\p{L}\p{N}'’])(he|she|him|her|his|hers|they|them|their) ?$/iu;

/** A "him" or "her" that was just typed at the end of `before`, with where it starts. */
export function findTypedPronoun(before: string): { at: number; word: string } | undefined {
  const match = before.match(PRONOUN);
  return match ? { at: match.index as number, word: match[1] } : undefined;
}

/** A line without its Markdown marks: links become their names and task tags go. */
export function plainJournalLine(line: string, nameOf?: JournalNameOf): string {
  return writeName(stripJournalStamps(line).replace(BOX_PATTERN, ''), nameOf)
    .replace(/^\s*(#{1,3}|>|[-*]|\d+\.) /, '')
    .replace(/\*\*|~~|[*`]|(?<!\w)_|_(?!\w)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Whether a line has something written on it, and not only its marks. */
export function hasJournalWords(line: string): boolean {
  return !/^[-*>#[\]\s]*$/.test(plainJournalLine(line));
}

const WORD = /[\p{L}\p{N}][\p{L}\p{N}\p{M}'’-]*/gu;

/** Words written, without Markdown marks, link addresses or task tags. */
export function countJournalWords(text: string): number {
  let count = 0;
  for (const line of text.split('\n')) count += plainJournalLine(line).match(WORD)?.length ?? 0;
  return count;
}

function isSubsequence(lines: string[], of: string[]): boolean {
  let i = 0;
  for (const line of of) if (i < lines.length && lines[i] === line) i++;
  return i === lines.length;
}

/**
 * Two versions of one page, both changed since they were last the same. Nothing written is dropped: the lines both
 * start and end with are kept once, and where they differ both versions follow each other (`first` on top). When one
 * version already holds every line of the other, it is used as it is.
 */
export function mergeJournalText(first: string, second: string): string {
  if (first === second) return first;
  // Lines are compared without their times, so a stamped line and the same words typed on don't count as two
  const bareFirst = stripJournalStamps(first);
  const bareSecond = stripJournalStamps(second);
  if (bareFirst === bareSecond) {
    return findJournalStamps(second).length > findJournalStamps(first).length ? second : first;
  }
  // Typing on: one is the other with more at the end
  if (bareFirst.startsWith(bareSecond)) return first;
  if (bareSecond.startsWith(bareFirst)) return second;
  const a = first.split('\n');
  const b = second.split('\n');
  const bareA = bareFirst.split('\n');
  const bareB = bareSecond.split('\n');
  if (isSubsequence(bareA, bareB)) return second;
  if (isSubsequence(bareB, bareA)) return first;
  let start = 0;
  while (start < a.length && start < b.length && bareA[start] === bareB[start]) start++;
  let end = 0;
  while (end < a.length - start && end < b.length - start && bareA[a.length - 1 - end] === bareB[b.length - 1 - end])
    end++;
  return [...a.slice(0, a.length - end), ...b.slice(start, b.length - end), ...a.slice(a.length - end)].join('\n');
}

/** The page as Markdown any other app can read: links to the app's own items become their names. */
export function toPortableMarkdown(text: string, nameOf?: JournalNameOf): string {
  return text
    .split('\n')
    .map(line => {
      const stamp = findJournalStamps(line)[0];
      const written = writeName(stripJournalStamps(line), nameOf).trimEnd();
      if (!stamp) return written;
      return `${written} (${formatStampTime(stamp.at)}${stamp.place ? `, ${stamp.place}` : ''})`;
    })
    .join('\n');
}
