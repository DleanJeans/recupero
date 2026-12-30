import type { BehaviorEntry, Category, LogEntry } from '../types/behavior';
import { operationalDayDiff, toDateString, yesterday } from './date-utils';
import { formatEndDateLabel, getLogEndTimestamp } from './log-utils';
import { isLogFieldCounted } from './metadata-calculation-utils';
import { roundTo2 } from './number-utils';
import { Group } from './strings';

export interface DailyMetadataTotal {
  categoryId: string;
  categoryName: string;
  fieldKey: string;
  label: string;
  value: number;
  unit?: string;
  goal?: number;
}

export interface DayLogEntry {
  log: LogEntry;
  behavior: BehaviorEntry;
}

export interface DailyMetadataContribution {
  categoryId: string;
  fieldKey: string;
  log: LogEntry;
  behavior: BehaviorEntry;
  value: number;
  unit?: string;
}

/**
 * Sort behaviors by most recent activity (lastTimestamp descending),
 * with never-logged behaviors first, and name as tiebreaker.
 */
export function sortBehaviorsByRecent(behaviors: BehaviorEntry[]): BehaviorEntry[] {
  return [...behaviors].sort((a, b) => {
    if (a.lastTimestamp === null && b.lastTimestamp === null) return a.name.localeCompare(b.name);
    if (a.lastTimestamp === null) return -1;
    if (b.lastTimestamp === null) return 1;
    const diff = b.lastTimestamp - a.lastTimestamp;
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name);
  });
}

export type RecencyGroup =
  | typeof Group.NEVER
  | typeof Group.TODAY
  | typeof Group.YESTERDAY
  | typeof Group.THIS_WEEK
  | typeof Group.LAST_WEEK
  | typeof Group.LAST_MONTH
  | typeof Group.OLDER;

export const GROUP_ORDER: RecencyGroup[] = [
  Group.NEVER,
  Group.TODAY,
  Group.YESTERDAY,
  Group.THIS_WEEK,
  Group.LAST_WEEK,
  Group.LAST_MONTH,
  Group.OLDER,
];

export function getRecencyGroup(lastTimestamp: number | null, dayCutoffHour = 0): RecencyGroup {
  if (lastTimestamp === null) return Group.NEVER;

  const now = new Date();
  const date = new Date(lastTimestamp);
  const dayDiff = operationalDayDiff(now, date, dayCutoffHour);
  const days = Math.max(0, dayDiff);

  if (dayDiff === 0) return Group.TODAY;

  const y = yesterday(now, dayCutoffHour);
  if (toDateString(date, dayCutoffHour) === toDateString(y)) return Group.YESTERDAY;

  if (days < 7) return Group.THIS_WEEK;
  if (days < 14) return Group.LAST_WEEK;
  if (days < 60) return Group.LAST_MONTH;
  return Group.OLDER;
}

export interface RecencySection<T = BehaviorEntry> {
  title: RecencyGroup;
  data: T[];
}

export function groupBehaviorsByRecency(behaviors: BehaviorEntry[], dayCutoffHour = 0): RecencySection[] {
  const sorted = sortBehaviorsByRecent(behaviors);
  const groups = new Map<RecencyGroup, BehaviorEntry[]>();

  for (const group of GROUP_ORDER) {
    groups.set(group, []);
  }

  for (const behavior of sorted) {
    const group = getRecencyGroup(behavior.lastTimestamp, dayCutoffHour);
    groups.get(group)!.push(behavior);
  }

  return GROUP_ORDER.filter(group => (groups.get(group)?.length ?? 0) > 0).map(title => ({
    title,
    data: groups.get(title)!,
  }));
}

/** Sum of numeric metadata fields for a given category and day */
export function getDailyMetadataTotals(
  behaviors: BehaviorEntry[],
  category: Category,
  dateStr: string,
  dayCutoffHour = 0,
): Record<string, number> {
  const fields = category.metadataFields ?? [];
  if (fields.length === 0) return {};

  const totals: Record<string, number> = {};
  const categoryBehaviors = behaviors.filter(b => b.categoryId === category.id);

  for (const behavior of categoryBehaviors) {
    for (const log of behavior.logs) {
      if (!log.metadata) continue;
      const logDate = toDateString(new Date(log.timestamp), dayCutoffHour);
      if (logDate !== dateStr) continue;
      for (const field of fields) {
        const val = log.metadata[field.key];
        if (typeof val === 'number' && isLogFieldCounted(log, field)) {
          totals[field.key] = (totals[field.key] ?? 0) + val;
        }
      }
    }
  }

  return totals;
}

export function getBehaviorLogsForDate(behaviors: BehaviorEntry[], dateStr: string, dayCutoffHour = 0): DayLogEntry[] {
  const entries: DayLogEntry[] = [];

  for (const behavior of behaviors) {
    for (const log of behavior.logs) {
      const logDate = toDateString(new Date(log.timestamp), dayCutoffHour);
      if (logDate === dateStr) {
        entries.push({ log, behavior });
      }
    }
  }

  entries.sort((a, b) => b.log.timestamp - a.log.timestamp);
  return entries;
}

export function getDailyMetadataContributions(
  entries: DayLogEntry[],
  categories: Category[],
): DailyMetadataContribution[] {
  const categoryById = new Map(categories.map(category => [category.id, category]));
  const contributions: DailyMetadataContribution[] = [];

  for (const entry of entries) {
    if (!entry.log.metadata || !entry.behavior.categoryId) continue;

    const category = categoryById.get(entry.behavior.categoryId);
    if (!category) continue;

    const fields = category.metadataFields ?? [];
    if (fields.length === 0) continue;

    for (const field of fields) {
      const val = entry.log.metadata[field.key];
      if (typeof val !== 'number' || !isLogFieldCounted(entry.log, field)) continue;

      contributions.push({
        categoryId: category.id,
        fieldKey: field.key,
        log: entry.log,
        behavior: entry.behavior,
        value: roundTo2(val),
        unit: field.unit,
      });
    }
  }

  return contributions;
}

/** Combined metadata totals for ALL logs on a given date, across all categories.
 *  When the same field label exists in multiple categories, results are prefixed
 *  with the category name for disambiguation.
 *  Returns totals sorted by category order then metadata field order. */
export function getAllDailyMetadataTotals(
  behaviors: BehaviorEntry[],
  categories: Category[],
  dateStr: string,
  dayCutoffHour = 0,
): DailyMetadataTotal[] {
  const result: DailyMetadataTotal[] = [];
  const categoryById = new Map(categories.map(category => [category.id, category]));
  const totalsByCategory = new Map<string, Map<string, number>>();

  for (const behavior of behaviors) {
    if (!behavior.categoryId) continue;

    const category = categoryById.get(behavior.categoryId);
    if (!category) continue;

    const fields = category.metadataFields ?? [];
    if (fields.length === 0) continue;

    let categoryTotals = totalsByCategory.get(category.id);
    if (!categoryTotals) {
      categoryTotals = new Map<string, number>();
      totalsByCategory.set(category.id, categoryTotals);
    }

    for (const log of behavior.logs) {
      if (!log.metadata) continue;
      const logDate = toDateString(new Date(log.timestamp), dayCutoffHour);
      if (logDate !== dateStr) continue;
      for (const field of fields) {
        const val = log.metadata[field.key];
        if (typeof val === 'number' && isLogFieldCounted(log, field)) {
          const key = field.key;
          categoryTotals.set(key, (categoryTotals.get(key) ?? 0) + val);
        }
      }
    }
  }

  for (const category of categories) {
    const fields = category.metadataFields ?? [];
    if (fields.length === 0) continue;

    const categoryTotals = totalsByCategory.get(category.id);
    if (!categoryTotals) continue;

    for (const field of fields) {
      const total = categoryTotals.get(field.key);
      if (total === undefined) continue;
      result.push({
        categoryId: category.id,
        categoryName: category.name,
        fieldKey: field.key,
        label: field.label,
        value: roundTo2(total),
        unit: field.unit,
        goal: field.dailyGoal,
      });
    }
  }

  return result;
}

/** Groups by plain calendar day (ignores the day cut-off) so a 1 AM log never lands under Yesterday. */
export function groupLogsByRecency(logs: LogEntry[]): RecencySection<LogEntry>[] {
  const sorted = [...logs].sort((a, b) => getLogEndTimestamp(b) - getLogEndTimestamp(a));
  const groups = new Map<RecencyGroup, LogEntry[]>();

  for (const group of GROUP_ORDER) {
    groups.set(group, []);
  }

  for (const log of sorted) {
    const group = getRecencyGroup(getLogEndTimestamp(log), 0);
    groups.get(group)!.push(log);
  }

  return GROUP_ORDER.filter(group => (groups.get(group)?.length ?? 0) > 0).map(title => ({
    title,
    data: groups.get(title)!,
  }));
}

/** Log sections without the `hidden` logs. Sections left empty are dropped, but when every log is hidden the first
 *  one stays (empty), so its header and the toggles on it are still there. */
export function hideSectionLogs<T extends { data: LogEntry[] }>(sections: T[], hidden: ReadonlySet<string>): T[] {
  const kept = sections
    .map(section => ({ ...section, data: section.data.filter(log => !hidden.has(log.id)) }))
    .filter(section => section.data.length > 0);
  return kept.length > 0 || sections.length === 0 ? kept : [{ ...sections[0], data: [] }];
}

/**
 * The date line over the first log of each day, by log id: "Sun, Dec 27", with the year when it isn't this one.
 * Today and Yesterday need none, their section title already says the day.
 */
export function getDayLineLabels(sections: RecencySection<LogEntry>[], now = new Date()): Map<string, string> {
  const labels = new Map<string, string>();
  let lastDay = '';
  for (const section of sections) {
    if (section.title === Group.TODAY || section.title === Group.YESTERDAY) continue;
    for (const log of section.data) {
      const end = getLogEndTimestamp(log);
      const date = new Date(end);
      const day = toDateString(date, 0);
      if (day === lastDay) continue;
      lastDay = day;
      const year = date.getFullYear();
      labels.set(log.id, `${formatEndDateLabel(end)}${year === now.getFullYear() ? '' : `, ${year}`}`);
    }
  }
  return labels;
}

/** The log right after each one, by id, in sections sorted newest first. Gaps are only shown between such pairs. */
export function getNewerLogIds(sections: { data: LogEntry[] }[]): Map<string, string> {
  const logs = sections.flatMap(section => section.data);
  return new Map(logs.slice(1).map((log, i) => [log.id, logs[i].id]));
}
