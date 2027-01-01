import type { LinkFieldType } from '../utils/metadata-link-utils';

/** One day's page. */
export interface JournalPage {
  /** The day, "YYYY-MM-DD" (the app's own day, so it ends at the day cutoff hour). */
  id: string;
  /** Markdown. Links to the app's own items are written `[name](recupero://task/<id>)`, see journal-text-utils. */
  text: string;
  words: number;
  /** Time spent writing, in ms (pauses over 30 seconds don't count). */
  writingMs: number;
  startedAt: number;
  updatedAt: number;
}

export type JournalLinkType = LinkFieldType;

/** What the editor shows for a link: the item's name and icon as they are now. */
export interface JournalRef {
  label: string;
  /** Emoji shown before the name. */
  icon: string;
  /** Short state shown on a checkbox's task tag, e.g. "Today". */
  note?: string;
  /** The task is done: its checkbox is ticked. */
  done?: boolean;
  /** The item was deleted: the name written in the page is shown in grey. */
  gone?: boolean;
  /** Picture drawn in place of the emoji, when the item's icon is one. */
  image?: { uri: string; x?: number; y?: number; zoom?: number; rotation?: number };
  /** Hidden while "Hide private behaviors" is on: a linked word is hidden too. */
  private?: boolean;
}

/** By `<type>/<id>`. */
export type JournalRefs = Record<string, JournalRef>;
