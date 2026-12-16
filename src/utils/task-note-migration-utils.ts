import type { BehaviorEntry, Category, MetadataField } from '../types/behavior';
import type { TaskEntry } from '../types/task';

/** Key of the Task field this migration adds to a category that has none. */
export const MIGRATION_TASK_FIELD_KEY = 'task_link';

export interface TaskNoteMigrationReport {
  /** Logs linked to a task, their notes cleared. */
  converted: number;
  /** Notes left alone because several tasks share that exact name. */
  ambiguous: number;
  /** Notes left alone because the only task with that name is archived. */
  archived: number;
  /** Categories that got a Task field so the link has somewhere to live. */
  categoriesGainedField: number;
  /** When it ran (ms). */
  at: number;
}

export interface TaskNoteMigrationResult {
  behaviors: BehaviorEntry[];
  categories: Category[];
  report: TaskNoteMigrationReport;
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * One-time cleanup: a log whose note is exactly (trimmed, ignoring case) the name of one task gets linked to that
 * task in its category's Task field, and the note moves to `migratedNote` (so it can be undone). Logs that already
 * have a task, and notes that match no task, several tasks, or an archived task, are left untouched.
 */
export function convertTaskNamedNotes(
  behaviors: ReadonlyArray<BehaviorEntry>,
  categories: ReadonlyArray<Category>,
  tasks: ReadonlyArray<TaskEntry>,
  now = Date.now(),
  /** Only logs made before this time (ms) are looked at, so notes typed today are never turned into links. */
  before = Infinity,
): TaskNoteMigrationResult {
  const report: TaskNoteMigrationReport = {
    converted: 0,
    ambiguous: 0,
    archived: 0,
    categoriesGainedField: 0,
    at: now,
  };
  const candidates = tasks.filter(task => task.source !== 'behavior' && task.title.trim() !== '');
  const fieldKeyByCategory = new Map<string, string>();
  for (const category of categories) {
    const field = category.metadataFields?.find(f => f.type === 'task');
    if (field) fieldKeyByCategory.set(category.id, field.key);
  }
  const gained = new Set<string>();

  const nextBehaviors = behaviors.map(behavior => {
    let changed = false;
    const logs = behavior.logs.map(log => {
      if (log.timestamp >= before) return log;
      const note = log.metadata?.notes != null ? String(log.metadata.notes) : '';
      if (note.trim() === '') return log;
      const named = candidates.filter(task => sameName(task.title, note));
      if (named.length === 0) return log;
      if (named.length > 1) {
        report.ambiguous++;
        return log;
      }
      if (named[0].archived) {
        report.archived++;
        return log;
      }
      // A behaviour without a category keeps the link straight in the log under the default key.
      const hasCategory = behavior.categoryId != null && categories.some(c => c.id === behavior.categoryId);
      let key = MIGRATION_TASK_FIELD_KEY;
      if (hasCategory && behavior.categoryId) {
        const existing = fieldKeyByCategory.get(behavior.categoryId);
        if (existing) key = existing;
        else {
          fieldKeyByCategory.set(behavior.categoryId, key);
          gained.add(behavior.categoryId);
        }
      }
      if (log.metadata?.[key]) return log;
      const { notes: _removed, ...rest } = log.metadata ?? {};
      report.converted++;
      changed = true;
      return { ...log, metadata: { ...rest, [key]: named[0].id }, migratedNote: note };
    });
    return changed ? { ...behavior, logs } : behavior;
  });

  report.categoriesGainedField = gained.size;
  const nextCategories = categories.map(category => {
    if (!gained.has(category.id)) return category;
    const field: MetadataField = { key: MIGRATION_TASK_FIELD_KEY, type: 'task', label: 'Task' };
    return { ...category, metadataFields: [...(category.metadataFields ?? []), field] };
  });
  return { behaviors: nextBehaviors, categories: nextCategories, report };
}

/** Puts back the notes the migration moved: removes the task link and restores the note. Fields added stay. */
export function undoTaskNoteConversion(
  behaviors: ReadonlyArray<BehaviorEntry>,
  categories: ReadonlyArray<Category>,
): BehaviorEntry[] {
  return behaviors.map(behavior => {
    if (!behavior.logs.some(log => log.migratedNote != null)) return behavior;
    const fieldKey = categories
      .find(c => c.id === behavior.categoryId)
      ?.metadataFields?.find(f => f.type === 'task')?.key;
    return {
      ...behavior,
      logs: behavior.logs.map(log => {
        if (log.migratedNote == null) return log;
        const { migratedNote, ...rest } = log;
        const metadata: Record<string, string | number> = { ...(log.metadata ?? {}), notes: migratedNote };
        if (fieldKey) delete metadata[fieldKey];
        return { ...rest, metadata };
      }),
    };
  });
}

/** The fields plus a Task field when there is none (key `MIGRATION_TASK_FIELD_KEY`), for forms that should always offer one. */
export function withTaskField(fields: MetadataField[] | undefined): MetadataField[] {
  const list = fields ?? [];
  if (list.some(field => field.type === 'task')) return list;
  return [...list, { key: MIGRATION_TASK_FIELD_KEY, type: 'task', label: 'Task' }];
}

/** Logs from before this moment (2026-12-16 00:40 UTC) are the old ones whose notes may name a task. */
export const TASK_NOTE_CUTOFF = Date.UTC(2026, 11, 16, 0, 40);
