import type { BehaviorEntry, Category, LogEntry } from '../types/behavior';

/** Fixed ids, so a phone and a computer that both write first don't make two of them. */
export const JOURNAL_BEHAVIOR_ID = 'journaling';
export const JOURNAL_CATEGORY_ID = 'journaling';
export const JOURNAL_WORDS_KEY = 'words';
const JOURNAL_LOG_PREFIX = 'journal-';
export const journalLogId = (date: string) => `${JOURNAL_LOG_PREFIX}${date}`;
/** Deleted journal days remembered. Only the last few can still be written on. */
const SKIPPED_KEPT = 14;

/** A day gets its log once it has a minute of writing or enough words for a star. */
const MIN_LOG_MS = 60_000;

export interface JournalLogInput {
  date: string;
  start: number;
  writingMs: number;
  words: number;
  goal: number;
  /** Words that make a log without a full minute of writing. */
  minWords: number;
}

export function isJournalLogDue({ writingMs, words, minWords }: JournalLogInput): boolean {
  return words > 0 && (writingMs >= MIN_LOG_MS || words >= minWords);
}

const isJournalLog = (log: LogEntry) => log.id.startsWith(JOURNAL_LOG_PREFIX);

function findLatestJournalHolder(behaviors: ReadonlyArray<BehaviorEntry>): BehaviorEntry | undefined {
  let found: BehaviorEntry | undefined;
  let latest = '';
  for (const behavior of behaviors) {
    for (const log of behavior.logs) {
      // The id ends in the date, so the newest day sorts last
      if (isJournalLog(log) && log.id > latest) {
        latest = log.id;
        found = behavior;
      }
    }
  }
  return found;
}

/** Remembers that the user deleted a journal day's log, so writing more doesn't bring it back. */
export function withSkippedJournalLog(behavior: BehaviorEntry, logId: string): BehaviorEntry {
  if (!logId.startsWith(JOURNAL_LOG_PREFIX) || behavior.skippedLogIds?.includes(logId)) return behavior;
  return { ...behavior, skippedLogIds: [...(behavior.skippedLogIds ?? []), logId].slice(-SKIPPED_KEPT) };
}

/** The behaviour journal days are logged on: ours, or one the user already named Journal or Journaling. */
export function findJournalBehavior(behaviors: ReadonlyArray<BehaviorEntry>): BehaviorEntry | undefined {
  return (
    behaviors.find(behavior => behavior.id === JOURNAL_BEHAVIOR_ID) ??
    // The one that already holds journal days, also after being renamed or archived
    findLatestJournalHolder(behaviors) ??
    behaviors.find(behavior => !behavior.archivedAt && /^journal(l?ing)?$/i.test(behavior.name.trim()))
  );
}

function makeCategory(goal: number): Category {
  return {
    id: JOURNAL_CATEGORY_ID,
    name: 'Journaling',
    emoji: '📓',
    metadataFields: [{ key: JOURNAL_WORDS_KEY, label: 'Words', dailyGoal: goal, listDisplay: 'bar' }],
  };
}

function makeBehavior(): BehaviorEntry {
  return {
    id: JOURNAL_BEHAVIOR_ID,
    name: 'Journaling',
    type: 'desirable',
    icon: '📓',
    categoryId: JOURNAL_CATEGORY_ID,
    // Hidden together with the journal by "Hide private behaviors"
    private: true,
    lastTimestamp: null,
    metadata: {},
    logs: [],
    cooldownMinutes: 0,
    xpEnabled: true,
    durationXpEnabled: true,
  };
}

interface JournalLogState {
  behaviors: BehaviorEntry[];
  categories: Category[];
}

/** Adds the day's log, or updates it as the page grows. Makes the Journaling behaviour the first time. */
export function withJournalLog<S extends JournalLogState>(state: S, input: JournalLogInput): S | JournalLogState {
  const existing = findJournalBehavior(state.behaviors);
  const id = journalLogId(input.date);
  const previous = existing?.logs.find(log => log.id === id);
  // A log that is already there follows the page, also down to an emptied one
  if (!previous && (!isJournalLogDue(input) || state.behaviors.some(item => item.skippedLogIds?.includes(id))))
    return state;
  const behavior = existing ?? makeBehavior();
  // The log's own start, which the user may have changed
  const start = previous?.timestamp ?? input.start;
  // Whole minutes and the last word count, so an update that says nothing new changes nothing
  const endTimestamp = start + Math.max(1, Math.round(input.writingMs / 60_000)) * 60_000;
  if (previous?.endTimestamp === endTimestamp && previous.metadata?.[JOURNAL_WORDS_KEY] === input.words) return state;
  const log: LogEntry = {
    ...previous,
    id,
    timestamp: start,
    endTimestamp,
    metadata: { ...previous?.metadata, [JOURNAL_WORDS_KEY]: input.words },
  };
  const next: BehaviorEntry = {
    ...behavior,
    lastTimestamp: Math.max(behavior.lastTimestamp ?? 0, endTimestamp),
    logs: previous ? behavior.logs.map(item => (item.id === id ? log : item)) : [...behavior.logs, log],
  };
  const needsCategory = !existing && !state.categories.some(category => category.id === JOURNAL_CATEGORY_ID);
  return {
    ...state,
    behaviors: existing ? state.behaviors.map(item => (item === existing ? next : item)) : [...state.behaviors, next],
    categories: needsCategory ? [...state.categories, makeCategory(input.goal)] : state.categories,
  };
}

/** Our own category with a new words goal. Any other category is left as the user set it. */
export function withJournalGoal(categories: Category[], goal: number): Category[] {
  return categories.map(category =>
    category.id === JOURNAL_CATEGORY_ID
      ? {
          ...category,
          metadataFields: category.metadataFields?.map(field =>
            field.key === JOURNAL_WORDS_KEY ? { ...field, dailyGoal: goal } : field,
          ),
        }
      : category,
  );
}
