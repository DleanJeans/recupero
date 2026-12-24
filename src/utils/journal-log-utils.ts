import type { BehaviorEntry, Category, LogEntry } from '../types/behavior';

/** Fixed ids, so a phone and a computer that both write first don't make two of them. */
export const JOURNAL_BEHAVIOR_ID = 'journaling';
export const JOURNAL_CATEGORY_ID = 'journaling';
export const JOURNAL_WORDS_KEY = 'words';
export const journalLogId = (date: string) => `journal-${date}`;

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

/** The behaviour journal days are logged on: ours, or one the user already named Journal or Journaling. */
export function findJournalBehavior(behaviors: ReadonlyArray<BehaviorEntry>): BehaviorEntry | undefined {
  return (
    behaviors.find(behavior => behavior.id === JOURNAL_BEHAVIOR_ID) ??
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
  if (!isJournalLogDue(input)) return state;
  const existing = findJournalBehavior(state.behaviors);
  const behavior = existing ?? makeBehavior();
  const id = journalLogId(input.date);
  const previous = behavior.logs.find(log => log.id === id);
  // Whole minutes and the last word count, so an update that says nothing new changes nothing
  const endTimestamp = input.start + Math.max(1, Math.round(input.writingMs / 60_000)) * 60_000;
  if (previous?.endTimestamp === endTimestamp && previous.metadata?.[JOURNAL_WORDS_KEY] === input.words) return state;
  const log: LogEntry = {
    ...previous,
    id,
    timestamp: input.start,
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
