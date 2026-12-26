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
}

/** Label of the link "Make it a task" puts at the end of a checkbox line. */
export const TASK_TAG = 'task';

const LINK = /\[([^\]\n]*)\]\(recupero:\/\/(task|behavior|person)\/([\w-]+)(?:\?log=([\w-]+))?\)/g;
/** A checkbox at the start of a line: "- [ ] ", "[x] " or just "[] ". */
export const BOX_PATTERN = /^(\s*)(?:[-*] )?\[([ xX]?)\] /;

export const journalRefKey = (type: JournalLinkType, id: string) => `${type}/${id}`;

export function formatJournalLink(type: JournalLinkType, id: string, label: string, logId?: string): string {
  return `[${label.replace(/[[\]\n]/g, ' ').trim()}](recupero://${type}/${id}${logId ? `?log=${logId}` : ''})`;
}

export function findJournalLinks(text: string): JournalLink[] {
  return [...text.matchAll(LINK)].map(match => ({
    at: match.index,
    length: match[0].length,
    label: match[1],
    type: match[2] as JournalLinkType,
    id: match[3],
    logId: match[4],
    tag: match[2] === 'task' && match[1] === TASK_TAG,
  }));
}

/** The task or behavior a checkbox line is tied to: the first one linked in it. */
export function getBoxLink(line: string): JournalLink | undefined {
  return BOX_PATTERN.test(line) ? findJournalLinks(line).find(link => link.type !== 'person') : undefined;
}

/** An item's name now, or undefined when it was deleted. */
export type JournalNameOf = (type: JournalLinkType, id: string) => string | undefined;

/** A link written as a name: the current one, else the one saved with the link. Task tags go. */
const writeName = (line: string, nameOf?: JournalNameOf) =>
  line.replace(LINK, (_match, label: string, type: JournalLinkType, id: string) =>
    type === 'task' && label === TASK_TAG ? '' : (nameOf?.(type, id) ?? label),
  );

/** A line without its Markdown marks: links become their names and task tags go. */
export function plainJournalLine(line: string, nameOf?: JournalNameOf): string {
  return writeName(line.replace(BOX_PATTERN, ''), nameOf)
    .replace(/^\s*(#{1,3}|>|[-*]|\d+\.) /, '')
    .replace(/\*\*|~~|[*`]|(?<!\w)_|_(?!\w)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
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
  // Typing on: one is the other with more at the end
  if (first.startsWith(second)) return first;
  if (second.startsWith(first)) return second;
  const a = first.split('\n');
  const b = second.split('\n');
  if (isSubsequence(a, b)) return second;
  if (isSubsequence(b, a)) return first;
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  return [...a.slice(0, a.length - end), ...b.slice(start, b.length - end), ...a.slice(a.length - end)].join('\n');
}

/** The page as Markdown any other app can read: links to the app's own items become their names. */
export function toPortableMarkdown(text: string, nameOf?: JournalNameOf): string {
  return text
    .split('\n')
    .map(line => writeName(line, nameOf).trimEnd())
    .join('\n');
}
