import type { LogEntry } from '../types/behavior';
import type { TaskEntry } from '../types/task';
import { getPickableTasks } from './metadata-link-utils';

export type TaskMatchQuality = 'exact' | 'close';

export interface TaskMatch {
  task: TaskEntry;
  quality: TaskMatchQuality;
}

/** Lower case, no accents (phở = pho, đ = d), only letters and digits split by single spaces. */
export function normalizeTaskText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const compact = (text: string) => text.replace(/ /g, '');

/** True when the notes only repeat the task's name (so they can be cleared once the task is linked). */
export function notesEqualTaskTitle(notes: string, title: string): boolean {
  const a = compact(normalizeTaskText(notes));
  return a !== '' && a === compact(normalizeTaskText(title));
}

/** Share of words in common, from 0 to 1, over the longer of the two. */
function wordOverlap(a: string, b: string): number {
  const wordsA = new Set(a.split(' ').filter(Boolean));
  const wordsB = new Set(b.split(' ').filter(Boolean));
  if (wordsA.size === 0 || wordsB.size === 0) return 0;
  let shared = 0;
  for (const word of wordsA) if (wordsB.has(word)) shared++;
  return shared / Math.max(wordsA.size, wordsB.size);
}

function closeness(notes: string, title: string): number {
  const a = normalizeTaskText(notes);
  const b = normalizeTaskText(title);
  if (!a || !b) return 0;
  if (compact(a) === compact(b)) return 2;
  const shorter = compact(a).length <= compact(b).length ? compact(a) : compact(b);
  const longer = shorter === compact(a) ? compact(b) : compact(a);
  if (shorter.length >= 4 && longer.includes(shorter)) return 1;
  const overlap = wordOverlap(a, b);
  return overlap >= 0.5 ? overlap : 0;
}

/** Day distance between a task's nearest done date (or creation) and a time. */
function taskDistance(task: TaskEntry, at: number): number {
  const times = Object.values(task.completedAtByDate ?? {});
  if (times.length === 0) times.push(task.createdAt);
  return Math.min(...times.map(time => Math.abs(time - at)));
}

/**
 * The task the notes name: exact (same title ignoring case, accents and spaces) or close (one contains the other,
 * or at least half the words shared). Ties go to the task done nearest `at`.
 */
export function findTaskForNotes(
  notes: string | undefined,
  tasks: ReadonlyArray<TaskEntry>,
  at = Date.now(),
): TaskMatch | undefined {
  if (!notes?.trim()) return undefined;
  let best: { task: TaskEntry; score: number; distance: number } | undefined;
  for (const task of getPickableTasks(tasks)) {
    const score = closeness(notes, task.title);
    if (score === 0) continue;
    const distance = taskDistance(task, at);
    if (!best || score > best.score || (score === best.score && distance < best.distance)) {
      best = { task, score, distance };
    }
  }
  return best ? { task: best.task, quality: best.score >= 2 ? 'exact' : 'close' } : undefined;
}

/** Picker order: the task matching the notes, then this behaviour's tasks, then the rest. */
export function orderTasksForLog(
  tasks: ReadonlyArray<TaskEntry>,
  behaviorId: string | undefined,
  notes: string | undefined,
): { tasks: TaskEntry[]; suggestedId?: string } {
  const pickable = getPickableTasks(tasks);
  const suggestedId = findTaskForNotes(notes, tasks)?.task.id;
  const rank = (task: TaskEntry) =>
    task.id === suggestedId ? 0 : behaviorId && task.behaviorId === behaviorId ? 1 : 2;
  return {
    tasks: pickable
      .map((task, i) => ({ task, i }))
      .sort((a, b) => rank(a.task) - rank(b.task) || a.i - b.i)
      .map(e => e.task),
    suggestedId,
  };
}

export interface NotesTaskRow {
  log: LogEntry;
  notes: string;
  match?: TaskMatch;
}

/** Logs with notes and no linked task, each with its best task match, grouped exact / close / none. */
export function groupLogsByTaskMatch(
  logs: ReadonlyArray<LogEntry>,
  taskFieldKey: string | undefined,
  tasks: ReadonlyArray<TaskEntry>,
): { exact: NotesTaskRow[]; close: NotesTaskRow[]; none: NotesTaskRow[] } {
  const groups = { exact: [] as NotesTaskRow[], close: [] as NotesTaskRow[], none: [] as NotesTaskRow[] };
  const sorted = [...logs].sort((a, b) => b.timestamp - a.timestamp);
  for (const log of sorted) {
    const notes = log.metadata?.notes != null ? String(log.metadata.notes).trim() : '';
    if (!notes) continue;
    if (taskFieldKey && log.metadata?.[taskFieldKey]) continue;
    const match = findTaskForNotes(notes, tasks, log.timestamp);
    groups[match?.quality ?? 'none'].push({ log, notes, match });
  }
  return groups;
}
