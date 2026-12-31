import type { BehaviorEntry, LogEntry, LogSource } from '../types/behavior';

/** Sources that count time in an app or on its website. */
const USAGE_SOURCES: ReadonlySet<LogSource> = new Set<LogSource>([
  'app-usage',
  'site-visit',
  'browser-visit',
  'mac-app',
]);

/** Overlapping logs from this moment on count once. Older ones keep their times and XP. */
export const OVERLAPS_COUNT_ONCE_FROM = Date.UTC(2026, 11, 30, 7);

/** What is left of a website visit after taking out the app's time has to be this long to stay a log. */
const MIN_LEFT_MS = 60_000;

/** Every source whose time is in this log. A log of phone and computer time at once has more than one. */
export function getLogSources(log: Pick<LogEntry, 'source' | 'sources'>): LogSource[] {
  if (log.sources?.length) return log.sources;
  return log.source ? [log.source] : [];
}

/** Logged automatically by time in an app or on a website, also when edited since. */
export function isUsageLog(log: Pick<LogEntry, 'source' | 'sources'>): boolean {
  return getLogSources(log).some(source => USAGE_SOURCES.has(source));
}

export function sharesLogSource(a: LogEntry, b: LogEntry): boolean {
  const sources = getLogSources(a);
  return getLogSources(b).some(source => sources.includes(source));
}

/** `log` with the other log's sources added. `sources` is only kept when there is more than one. */
export function withLogSourcesOf(log: LogEntry, other: LogEntry): LogEntry {
  const sources = [...new Set([...getLogSources(log), ...getLogSources(other)])].sort();
  return sources.length > 1 ? { ...log, sources } : log;
}

/** An app or website log that nobody edited, tagged with cues, stacked or gave values: safe to join or shorten. */
export function isUntouchedUsageLog(log: LogEntry, protectedIds: ReadonlySet<string> = new Set()): boolean {
  return (
    log.source != null &&
    USAGE_SOURCES.has(log.source) &&
    log.endTimestamp != null &&
    log.editedAt == null &&
    !log.cues?.length &&
    !log.stackId &&
    Object.keys(log.metadata ?? {}).length === 0 &&
    !protectedIds.has(log.id)
  );
}

interface OverlapOptions {
  /** Logs with a need amount set by hand: never joined or shortened. */
  protectedIds?: ReadonlySet<string>;
  /** Only these logs' overlaps are looked at, whatever their date (logs just brought in from another behavior). */
  movedIds?: ReadonlySet<string>;
}

const byStart = (a: LogEntry, b: LogEntry) => a.timestamp - b.timestamp || (a.id < b.id ? -1 : 1);
const endOf = (log: LogEntry) => log.endTimestamp ?? log.timestamp;

/**
 * Counts time once when two devices log the same behavior at the same time (the app on the phone, its website on a
 * computer): overlapping untouched logs become one, from the first start to the last end, with the sources of both.
 * The earliest log's id stays, so two devices that do this on their own end up with the same log. A behavior with
 * sub-behaviors keeps its logs apart instead (app logs are cut and tagged by sub): the website's logs lose the part
 * the app covers. Returns the same list when nothing overlaps, and running it again changes nothing.
 */
export function countOverlapsOnce(
  behavior: Pick<BehaviorEntry, 'logs' | 'subBehaviors'>,
  options: OverlapOptions = {},
): LogEntry[] {
  const { logs } = behavior;
  const { protectedIds, movedIds } = options;
  const inScope = (log: LogEntry) => movedIds != null || log.timestamp >= OVERLAPS_COUNT_ONCE_FROM;
  if (behavior.subBehaviors?.length) return trimVisitsUnderApp(logs, inScope, options);

  const candidates = logs.filter(log => inScope(log) && isUntouchedUsageLog(log, protectedIds)).sort(byStart);
  const replaced = new Map<string, LogEntry | null>();
  let current: LogEntry | undefined;
  let currentMoved = false;
  for (const log of candidates) {
    const moved = movedIds?.has(log.id) ?? true;
    if (current && log.timestamp < endOf(current) && (moved || currentMoved)) {
      current = withLogSourcesOf({ ...current, endTimestamp: Math.max(endOf(current), endOf(log)) }, log);
      currentMoved ||= moved;
      replaced.set(current.id, current);
      replaced.set(log.id, null);
    } else if (!current || endOf(log) >= endOf(current)) {
      current = log;
      currentMoved = moved;
    }
  }
  return applyReplaced(logs, replaced);
}

/** Takes the app's time out of untouched website logs. */
function trimVisitsUnderApp(
  logs: LogEntry[],
  inScope: (log: LogEntry) => boolean,
  { protectedIds, movedIds }: OverlapOptions,
): LogEntry[] {
  const appLogs = logs.filter(log => log.source === 'app-usage' && log.endTimestamp != null).sort(byStart);
  const visits = logs
    .filter(log => inScope(log) && log.source !== 'app-usage' && isUntouchedUsageLog(log, protectedIds))
    .sort(byStart);
  const replaced = new Map<string, LogEntry | null>();
  const added: LogEntry[] = [];
  let previous: LogEntry | undefined;
  for (const visit of visits) {
    const moved = movedIds?.has(visit.id) ?? true;
    // A visit read again in full covers the pieces an earlier trim left of it
    if (previous && moved && endOf(visit) <= endOf(previous) && previous.subId === visit.subId) {
      replaced.set(visit.id, null);
      continue;
    }
    previous = visit;
    const covering = appLogs.filter(
      app => app.timestamp < endOf(visit) && endOf(app) > visit.timestamp && (moved || (movedIds?.has(app.id) ?? true)),
    );
    if (covering.length === 0) continue;
    const pieces: { start: number; end: number }[] = [];
    let start = visit.timestamp;
    for (const app of covering) {
      if (app.timestamp - start >= MIN_LEFT_MS) pieces.push({ start, end: app.timestamp });
      start = Math.max(start, endOf(app));
    }
    if (endOf(visit) - start >= MIN_LEFT_MS) pieces.push({ start, end: endOf(visit) });
    replaced.set(
      visit.id,
      pieces.length > 0 ? { ...visit, timestamp: pieces[0].start, endTimestamp: pieces[0].end } : null,
    );
    for (const piece of pieces.slice(1)) {
      added.push({ ...visit, id: `${visit.id}~${piece.start}`, timestamp: piece.start, endTimestamp: piece.end });
    }
  }
  const taken = new Set(added.map(log => log.id));
  const kept = applyReplaced(logs, replaced);
  return added.length > 0 ? [...kept.filter(log => !taken.has(log.id)), ...added] : kept;
}

/** `logs` with each replaced log swapped in place (null = dropped). The same list when nothing was replaced. */
function applyReplaced(logs: LogEntry[], replaced: Map<string, LogEntry | null>): LogEntry[] {
  if (replaced.size === 0) return logs;
  return logs.flatMap(log => {
    const next = replaced.get(log.id);
    if (next === undefined) return [log];
    return next === null ? [] : [next];
  });
}
