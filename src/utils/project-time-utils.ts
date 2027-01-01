import type { BehaviorEntry, LogEntry } from '../types/behavior';
import { addDaysToDateString, getDayStartTimestamp, toDateString } from './date-utils';
import { normalizeHex } from './hex-color-utils';
import { isUsageLog } from './log-overlap-utils';
import {
  findSub,
  getOtherSubId,
  getSubBehaviors,
  getSubColor,
  SUB_COLORS,
  SUB_NO_XP_COLOR,
} from './sub-behavior-utils';

/** How the Project time screen adds up time (REC-155). */
export interface ProjectTimeSettings {
  /** Behaviors switched on or off by hand, by id. The others join by themselves when they share a project name. */
  behaviors: Record<string, boolean>;
  /** Projects said to be the same as another one: key to key. */
  sameAs: Record<string, string>;
  /** Overlapping logs count in full instead of once. */
  countTwice: boolean;
}

export const DEFAULT_PROJECT_TIME: ProjectTimeSettings = { behaviors: {}, sameAs: {}, countTwice: false };

/** Time with no project. */
export const NO_PROJECT = '';

/** Projects are matched by name; capitals and spaces don't matter. */
export const projectKey = (name: string) => name.replace(/\s+/g, '').toLowerCase();

const own = <T>(record: Record<string, T>, key: string): T | undefined =>
  Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined;

/** The project a name counts for, after the ones said to be the same. */
export function resolveProjectKey(key: string, sameAs: Record<string, string>): string {
  const seen = new Set<string>();
  let current = key;
  while (!seen.has(current)) {
    seen.add(current);
    const next = own(sameAs, current);
    if (next === undefined) return current;
    current = next;
  }
  return key;
}

/** Every named sub-behavior of a behavior, "Other" left out. */
function getProjectSubs(behavior: BehaviorEntry) {
  const otherId = getOtherSubId(behavior);
  return getSubBehaviors(behavior).filter(sub => sub.id !== otherId && projectKey(sub.name) !== '');
}

const isAutoTracked = (behavior: BehaviorEntry) =>
  behavior.autoTrackApp != null || behavior.autoTrackMacApp != null || behavior.autoTrackSite != null;

export interface ProjectBehaviorChoice {
  behavior: BehaviorEntry;
  /** Has a project another behavior has too. */
  shares: boolean;
  on: boolean;
}

/** Every behavior with projects, archived ones too: automatic ones first, and whether each one counts. */
export function getProjectBehaviorChoices(
  behaviors: BehaviorEntry[],
  settings: ProjectTimeSettings,
): ProjectBehaviorChoice[] {
  const candidates = behaviors.flatMap(behavior => {
    const keys = new Set(getProjectSubs(behavior).map(sub => resolveProjectKey(projectKey(sub.name), settings.sameAs)));
    return keys.size > 0 ? [{ behavior, keys }] : [];
  });
  const uses = new Map<string, number>();
  for (const { keys } of candidates) for (const key of keys) uses.set(key, (uses.get(key) ?? 0) + 1);
  return candidates
    .map(({ behavior, keys }) => {
      const shares = [...keys].some(key => (uses.get(key) ?? 0) > 1);
      return { behavior, shares, on: own(settings.behaviors, behavior.id) ?? shares };
    })
    .sort((a, b) => Number(isAutoTracked(b.behavior)) - Number(isAutoTracked(a.behavior)));
}

export interface ProjectInfo {
  key: string;
  label: string;
  color: string;
  /** Other names that count for it because they were said to be the same. */
  alsoNamed: { key: string; label: string }[];
}

/** Every project of these behaviors, with one name and a colour no other project has while colours last. */
export function getProjects(behaviors: BehaviorEntry[], settings: ProjectTimeSettings): ProjectInfo[] {
  const names = new Map<string, Map<string, { label: string; color: string }>>();
  for (const behavior of behaviors) {
    for (const sub of getProjectSubs(behavior)) {
      const key = projectKey(sub.name);
      const root = resolveProjectKey(key, settings.sameAs);
      const group = names.get(root) ?? new Map<string, { label: string; color: string }>();
      names.set(root, group);
      const color = getSubColor(behavior, sub.id);
      const known = group.get(key);
      // A time-only sub is grey, like time with no project: another behavior's colour for it is better
      if (!known) group.set(key, { label: sub.name.trim(), color });
      else if (known.color === SUB_NO_XP_COLOR) known.color = color;
    }
  }
  const used = new Set<string>([SUB_NO_XP_COLOR]);
  return [...names].map(([key, group]) => {
    const main = group.get(key) ?? [...group.values()][0];
    const color = used.has(main.color) ? (SUB_COLORS.find(other => !used.has(other)) ?? main.color) : main.color;
    used.add(color);
    const alsoNamed = [...group].filter(([, name]) => name !== main).map(([id, { label }]) => ({ key: id, label }));
    return { key, label: main.label, color, alsoNamed };
  });
}

/** A stretch of a log's time that counts, and the project it counts for. */
export interface ProjectPiece {
  behaviorId: string;
  log: LogEntry;
  key: string;
  start: number;
  end: number;
}

/** The timed logs of these behaviors with the project each one is tagged with. */
function getTaggedLogs(behaviors: BehaviorEntry[], settings: ProjectTimeSettings): ProjectPiece[] {
  return behaviors.flatMap(behavior => {
    const otherId = getOtherSubId(behavior);
    const keys = new Map(
      getProjectSubs(behavior).map(sub => [sub.id, resolveProjectKey(projectKey(sub.name), settings.sameAs)]),
    );
    return behavior.logs.flatMap(log => {
      const end = log.endTimestamp;
      if (end == null || end <= log.timestamp) return [];
      const sub = findSub(behavior, log.subId);
      const key = sub && sub.id !== otherId ? (keys.get(sub.id) ?? NO_PROJECT) : NO_PROJECT;
      return [{ behaviorId: behavior.id, log, key, start: log.timestamp, end }];
    });
  });
}

/** Takes the time from `start` to `end` that no earlier piece has, and adds it to `covered` (sorted, no overlaps). */
function takeFree(covered: [number, number][], start: number, end: number): [number, number][] {
  let low = 0;
  let high = covered.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (covered[mid][1] < start) low = mid + 1;
    else high = mid;
  }
  const free: [number, number][] = [];
  let from = start;
  let last = low;
  while (last < covered.length && covered[last][0] <= end) {
    if (covered[last][0] > from) free.push([from, covered[last][0]]);
    from = Math.max(from, covered[last][1]);
    last++;
  }
  if (from < end) free.push([from, end]);
  const mergedStart = last > low ? Math.min(start, covered[low][0]) : start;
  const mergedEnd = last > low ? Math.max(end, covered[last - 1][1]) : end;
  covered.splice(low, last - low, [mergedStart, mergedEnd]);
  return free;
}

/**
 * The time of these behaviors, cut so that overlapping logs count once. A log with a project wins over one without,
 * then an automatic log over one written by hand, then the one that started first. The logs themselves don't change.
 */
export function getProjectPieces(behaviors: BehaviorEntry[], settings: ProjectTimeSettings): ProjectPiece[] {
  const logs = getTaggedLogs(behaviors, settings);
  if (settings.countTwice) return logs;
  const rank = (piece: ProjectPiece) => (piece.key === NO_PROJECT ? 2 : 0) + (isUsageLog(piece.log) ? 0 : 1);
  logs.sort((a, b) => rank(a) - rank(b) || a.start - b.start || (a.log.id < b.log.id ? -1 : 1));
  const covered: [number, number][] = [];
  return logs.flatMap(piece =>
    takeFree(covered, piece.start, piece.end).map(([start, end]) => ({ ...piece, start, end })),
  );
}

const overlap = (piece: { start: number; end: number }, from: number, to: number) =>
  Math.max(0, Math.min(piece.end, to) - Math.max(piece.start, from));

export interface ProjectTotal {
  key: string;
  ms: number;
  /** Time per behavior id. */
  byBehavior: Record<string, number>;
}

/** Time per project between two moments, most first and time with no project last. */
export function getProjectTotals(pieces: ProjectPiece[], from: number, to: number): ProjectTotal[] {
  const totals = new Map<string, ProjectTotal>();
  for (const piece of pieces) {
    const ms = overlap(piece, from, to);
    if (ms === 0) continue;
    const total = totals.get(piece.key) ?? { key: piece.key, ms: 0, byBehavior: {} };
    totals.set(piece.key, total);
    total.ms += ms;
    total.byBehavior[piece.behaviorId] = (total.byBehavior[piece.behaviorId] ?? 0) + ms;
  }
  return [...totals.values()].sort(
    (a, b) => Number(a.key === NO_PROJECT) - Number(b.key === NO_PROJECT) || b.ms - a.ms,
  );
}

/** All the time the Project time screen shows for today; undefined when no behavior counts there. */
export function getTodayProjectMs(
  behaviors: BehaviorEntry[],
  settings: ProjectTimeSettings,
  now: number,
  dayCutoffHour: number,
): number | undefined {
  const counted = getProjectBehaviorChoices(behaviors, settings).flatMap(choice =>
    choice.on ? [choice.behavior] : [],
  );
  if (counted.length === 0) return undefined;
  const { from, to } = getProjectTimeSpan('day', 0, now, undefined, dayCutoffHour, false);
  return getProjectTotals(getProjectPieces(counted, settings), from, to).reduce((sum, total) => sum + total.ms, 0);
}

/** Time between two moments that more than one log covers, beyond the first. */
export function getOverlapMs(behaviors: BehaviorEntry[], pieces: ProjectPiece[], from: number, to: number): number {
  let logged = 0;
  for (const behavior of behaviors) {
    for (const log of behavior.logs) {
      if (log.endTimestamp != null) logged += overlap({ start: log.timestamp, end: log.endTimestamp }, from, to);
    }
  }
  return Math.max(0, logged - pieces.reduce((sum, piece) => sum + overlap(piece, from, to), 0));
}

export type ProjectTimeRange = 'day' | 'week' | 'month' | 'all';

export interface TimeBucket {
  from: number;
  to: number;
  /** Under the column; empty when there is no room for it. */
  label: string;
  /** In full, e.g. "Thu, Dec 31". */
  name: string;
}

export interface ProjectTimeSpan {
  from: number;
  to: number;
  title: string;
  buckets: TimeBucket[];
}

const DAY_BUCKET_HOURS = 2;
const MS_PER_HOUR = 3_600_000;
/** Month labels that fit under the chart. */
const MAX_MONTH_LABELS = 8;

const noon = (date: string) => new Date(`${date}T12:00:00`);
const format = (date: string, options: Intl.DateTimeFormatOptions) => noon(date).toLocaleDateString('en-US', options);
const shortDate = (date: string) => format(date, { month: 'short', day: 'numeric' });
const longDay = (date: string) => format(date, { weekday: 'short', month: 'short', day: 'numeric' });

/** First day of the month `months` after the one `date` is in. */
function monthStart(date: string, months: number): string {
  const [year, month] = date.split('-').map(Number);
  return toDateString(new Date(year, month - 1 + months, 1, 12));
}

function formatHour(timestamp: number, hour12: boolean): string {
  const hour = new Date(timestamp).getHours();
  return hour12 ? `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}` : `${String(hour).padStart(2, '0')}:00`;
}

/**
 * The days a range shows and its chart columns. `offset` is 0 for now, -1 for the one before. All time starts in the
 * month of `firstTs`, the first log.
 */
export function getProjectTimeSpan(
  range: ProjectTimeRange,
  offset: number,
  now: number,
  firstTs: number | undefined,
  dayCutoffHour: number,
  hour12: boolean,
): ProjectTimeSpan {
  const today = toDateString(new Date(now), dayCutoffHour);
  const startOf = (date: string) => getDayStartTimestamp(date, dayCutoffHour);
  const days = (first: string, count: number, label: (date: string, index: number) => string): TimeBucket[] =>
    Array.from({ length: count }, (_, i) => {
      const date = addDaysToDateString(first, i);
      return {
        from: startOf(date),
        to: startOf(addDaysToDateString(date, 1)),
        label: label(date, i),
        name: longDay(date),
      };
    });
  const span = (title: string, buckets: TimeBucket[]): ProjectTimeSpan => ({
    from: buckets[0].from,
    to: buckets[buckets.length - 1].to,
    title,
    buckets,
  });

  if (range === 'day') {
    const date = addDaysToDateString(today, offset);
    const from = startOf(date);
    const to = startOf(addDaysToDateString(date, 1));
    const buckets: TimeBucket[] = [];
    const step = DAY_BUCKET_HOURS * MS_PER_HOUR;
    for (let start = from; start < to; start += step) {
      const end = Math.min(to, start + step);
      buckets.push({
        from: start,
        to: end,
        label: buckets.length % 3 === 0 ? formatHour(start, hour12) : '',
        name: `${formatHour(start, hour12)} to ${formatHour(end, hour12)}`,
      });
    }
    return span(offset === 0 ? 'Today' : offset === -1 ? 'Yesterday' : longDay(date), buckets);
  }
  if (range === 'week') {
    const last = addDaysToDateString(today, offset * 7);
    const first = addDaysToDateString(last, -6);
    return span(
      `${shortDate(first)} to ${shortDate(last)}`,
      days(first, 7, date => format(date, { weekday: 'short' })),
    );
  }
  if (range === 'month') {
    const first = monthStart(today, offset);
    const count = noon(addDaysToDateString(monthStart(first, 1), -1)).getDate();
    return span(
      format(first, { month: 'long', year: 'numeric' }),
      days(first, count, (_, i) => (i % 7 === 0 ? String(i + 1) : '')),
    );
  }
  const firstDate = toDateString(new Date(Math.min(firstTs ?? now, now)), dayCutoffHour);
  const months: string[] = [];
  for (let date = monthStart(firstDate, 0); date <= today; date = monthStart(date, 1)) months.push(date);
  const every = Math.ceil(months.length / MAX_MONTH_LABELS);
  return span(
    `Since ${format(firstDate, { month: 'short', day: 'numeric', year: 'numeric' })}`,
    months.map((date, i) => ({
      from: startOf(date),
      to: startOf(monthStart(date, 1)),
      label: i % every === 0 ? format(date, { month: 'short' }) : '',
      name: format(date, { month: 'long', year: 'numeric' }),
    })),
  );
}

/** One project's time in each bucket, per behavior id. */
export function getProjectColumns(
  pieces: ProjectPiece[],
  key: string,
  buckets: TimeBucket[],
): { total: number; byBehavior: Record<string, number> }[] {
  const columns = buckets.map(() => ({ total: 0, byBehavior: {} as Record<string, number> }));
  for (const piece of pieces) {
    if (piece.key !== key) continue;
    for (let i = 0; i < buckets.length; i++) {
      if (buckets[i].from >= piece.end) break;
      const ms = overlap(piece, buckets[i].from, buckets[i].to);
      if (ms === 0) continue;
      columns[i].total += ms;
      columns[i].byBehavior[piece.behaviorId] = (columns[i].byBehavior[piece.behaviorId] ?? 0) + ms;
    }
  }
  return columns;
}

export type ProjectLogRow =
  | { type: 'day'; id: string; label: string; ms: number }
  | {
      type: 'log';
      id: string;
      behaviorId: string;
      log: LogEntry;
      /** Its time in the range that counts. */
      ms: number;
      /** Time of the whole log that another log already counted. */
      countedMs: number;
    };

/** One project's logs from every behavior between two moments, newest first, with a line per day. */
export function getProjectLogRows(
  pieces: ProjectPiece[],
  key: string,
  from: number,
  to: number,
  dayCutoffHour: number,
): ProjectLogRow[] {
  const logs = new Map<string, Extract<ProjectLogRow, { type: 'log' }> & { pieceMs: number }>();
  for (const piece of pieces) {
    if (piece.key !== key) continue;
    const id = `${piece.behaviorId}/${piece.log.id}`;
    const row = logs.get(id) ?? {
      type: 'log',
      id,
      behaviorId: piece.behaviorId,
      log: piece.log,
      ms: 0,
      countedMs: 0,
      pieceMs: 0,
    };
    logs.set(id, row);
    row.ms += overlap(piece, from, to);
    row.pieceMs += piece.end - piece.start;
  }
  const rows: ProjectLogRow[] = [];
  let day: Extract<ProjectLogRow, { type: 'day' }> | undefined;
  for (const { pieceMs, ...row } of [...logs.values()].sort((a, b) => b.log.timestamp - a.log.timestamp)) {
    if (row.ms === 0) continue;
    const date = toDateString(new Date(row.log.timestamp), dayCutoffHour);
    if (day?.id !== date) {
      day = { type: 'day', id: date, label: longDay(date), ms: 0 };
      rows.push(day);
    }
    day.ms += row.ms;
    const length = (row.log.endTimestamp ?? row.log.timestamp) - row.log.timestamp;
    rows.push({ ...row, countedMs: Math.max(0, length - pieceMs) });
  }
  return rows;
}

/** How strong a behavior's part of a project's colour is, by its place among the behaviors: 1 down to 0.38. */
export const getBehaviorShare = (index: number, count: number) => (count < 2 ? 1 : 1 - (0.62 * index) / (count - 1));

/** `color` laid over `background` at `share` strength, as a solid colour. */
export function mixColors(color: string, background: string, share: number): string {
  const top = normalizeHex(color);
  const under = normalizeHex(background);
  if (!top || !under) return color;
  const channel = (at: number) => {
    const value = (hex: string) => Number.parseInt(hex.slice(at, at + 2), 16);
    return Math.round(value(top) * share + value(under) * (1 - share))
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(0)}${channel(2)}${channel(4)}`;
}
