import type { BehaviorEntry, Category, LogEntry, MetadataField } from '../types/behavior';
import {
  getAmountMetadataFields,
  getInitialLogMetadataValues,
  getManualMetadataFields,
} from './metadata-calculation-utils';
import {
  buildBehaviorFormMetadata,
  getBehaviorFormFields,
  getBehaviorInitialTypedFormulaKeys,
} from './metadata-form-utils';
import { getFieldLinkType, getFirstLinkField } from './metadata-link-utils';

function getCategory(categoryId: string | undefined, categories: readonly Category[]) {
  return categoryId ? categories.find(category => category.id === categoryId) : undefined;
}

/** What a behaviour gets without its own switch: on, except for undesirable ones and categories that turn it off. */
export function isTwoMinuteOnByDefault(type: BehaviorEntry['type'], category: Category | undefined): boolean {
  return type !== 'undesirable' && category?.twoMinute !== false;
}

/** The behaviour's own switch, else the default. */
export function isTwoMinuteOn(
  behavior: Pick<BehaviorEntry, 'twoMinute' | 'categoryId' | 'type'>,
  categories: readonly Category[],
): boolean {
  return behavior.twoMinute ?? isTwoMinuteOnByDefault(behavior.type, getCategory(behavior.categoryId, categories));
}

/** Number fields that can hold the score. */
export function getCountFieldOptions(fields: readonly MetadataField[]): MetadataField[] {
  const typed = [...getAmountMetadataFields([...fields]), ...getManualMetadataFields([...fields])];
  return fields.filter(field => !getFieldLinkType(field) && typed.includes(field));
}

/** The field filled in when the time is up: the category's pick, else one named like "reps", else the first
 *  number field. Undefined when the behaviour has none. */
export function getSprintCountField(
  behavior: BehaviorEntry,
  categories: readonly Category[],
): MetadataField | undefined {
  const category = getCategory(behavior.categoryId, categories);
  const { fields, amountField, amountOptedOut } = getBehaviorFormFields(behavior, category?.metadataFields ?? []);
  // Only the behaviour's selected Base field is asked for on its log form
  const options = getCountFieldOptions(fields).filter(
    field => !getAmountMetadataFields(fields).includes(field) || (!amountOptedOut && field === amountField),
  );
  return (
    options.find(field => category?.twoMinute && field.key === category.twoMinute.countField) ??
    options.find(field => /\breps?\b/i.test(`${field.label} ${field.unit ?? ''}`)) ??
    options[0]
  );
}

export interface SprintScores {
  /** Newest full 2-minute log. */
  last: number | undefined;
  best: number | undefined;
}

/** Best and last score of the behaviour's full 2-minute logs. */
export function getSprintScores(logs: readonly LogEntry[], countKey: string | undefined): SprintScores {
  let last: number | undefined;
  let lastAt = Number.NEGATIVE_INFINITY;
  let best: number | undefined;
  if (!countKey) return { last, best };
  for (const log of logs) {
    if (log.sprintSec == null) continue;
    const value = Number(log.metadata?.[countKey]);
    if (log.metadata?.[countKey] == null || !Number.isFinite(value)) continue;
    if (best == null || value > best) best = value;
    if (log.timestamp >= lastAt) {
      lastAt = log.timestamp;
      last = value;
    }
  }
  return { last, best };
}

/** What a 2-minute log saves: the behaviour's defaults, the typed score and the timer's task. */
export function buildSprintLogMetadata(
  behavior: BehaviorEntry,
  categories: readonly Category[],
  count: string,
  notes?: string,
  taskId?: string,
): LogEntry['metadata'] {
  const categoryFields = getCategory(behavior.categoryId, categories)?.metadataFields ?? [];
  const { fields, amountField } = getBehaviorFormFields(behavior, categoryFields);
  const countField = getSprintCountField(behavior, categories);
  const values = getInitialLogMetadataValues(fields, amountField, behavior.defaultMetadata);
  const typedFormulaKeys = getBehaviorInitialTypedFormulaKeys(behavior, categoryFields);
  if (countField) {
    values[countField.key] = count;
    typedFormulaKeys.push(countField.key);
  }
  const taskField = taskId ? getFirstLinkField(categoryFields, 'task') : undefined;
  if (taskField && taskId) values[taskField.key] = taskId;
  return buildBehaviorFormMetadata({
    behavior,
    categoryFields,
    values,
    typedFormulaKeys,
    notes: taskId ? undefined : notes,
  });
}

/** The score the entry opens with: the last 2-minute one, else the newest log that has the field, else 0. */
export function getInitialSprintCount(
  logs: readonly LogEntry[],
  countKey: string | undefined,
  last: number | undefined,
): string {
  if (!countKey) return '';
  if (last != null) return String(last);
  let newest: LogEntry | undefined;
  for (const log of logs) {
    if (log.metadata?.[countKey] != null && (!newest || log.timestamp > newest.timestamp)) newest = log;
  }
  return newest ? String(newest.metadata?.[countKey]) : '0';
}

/** One more or one fewer, never below 0. */
export function stepSprintCount(count: string, direction: 1 | -1): string {
  return String(Math.max(0, Number(((Number(count) || 0) + direction).toFixed(2))));
}
