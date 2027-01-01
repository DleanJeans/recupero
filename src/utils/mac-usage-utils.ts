import type { AutoTrackMacApp, BehaviorEntry, LogEntry } from '../types/behavior';
import { APP_USAGE_MAX_WINDOW_MS } from './app-usage-utils';
import { getDayStartTimestamp, toDateString } from './date-utils';

/** Finished time in one Mac app, exactly one log. The Mac app names it, so every device adds the same log. */
export interface MacBlock {
  id: string;
  app: string;
  start: number;
  end: number;
  /** The Mac that sent it (from its document's id). Each Mac is followed on its own. */
  device?: string;
}

/** An app the Mac has seen, for the Edit Behavior picker. */
export interface MacApp {
  bundleId: string;
  label: string;
  /** Time in the last 7 days */
  ms: number;
  /** PNG data URI */
  icon?: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

function parseList(text: unknown): Record<string, unknown>[] {
  if (typeof text !== 'string') return [];
  try {
    const list: unknown = JSON.parse(text);
    return Array.isArray(list) ? list.filter(isRecord) : [];
  } catch {
    return [];
  }
}

/** Blocks from a Mac's day document, keeping only well-formed ones. */
export function parseMacBlocks(text: unknown, now: number, docId = ''): MacBlock[] {
  // "day-<device>-<day number>"
  const device = /^day-(.+)-\d+$/.exec(docId)?.[1];
  return parseList(text).flatMap(({ id, app, start, end }) => {
    if (typeof id !== 'string' || !id.startsWith('mac-') || typeof app !== 'string' || !app) return [];
    if (typeof start !== 'number' || typeof end !== 'number') return [];
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end > now + 60_000) return [];
    return [{ id, app, start, end, ...(device ? { device } : {}) }];
  });
}

/** The apps of every Mac (one document each) as one list, most used first. */
export function parseMacApps(texts: unknown[]): MacApp[] {
  const byId = new Map<string, MacApp>();
  for (const { id, label, ms, icon } of texts.flatMap(parseList)) {
    if (typeof id !== 'string' || !id || typeof ms !== 'number' || !Number.isFinite(ms)) continue;
    const known = byId.get(id);
    byId.set(id, {
      bundleId: id,
      label: typeof label === 'string' && label ? label : id,
      ms: (known?.ms ?? 0) + ms,
      icon: typeof icon === 'string' && icon.startsWith('data:image/png;base64,') ? icon : known?.icon,
    });
  }
  return [...byId.values()].sort((a, b) => b.ms - a.ms);
}

/**
 * What the Mac needs to know, as the JSON text of users/{uid}/macUsage/tracked (TrackedInfo in
 * mac/Sources/UsageCore/Outbox.swift). Same settings, same text, so it is written only when something changed.
 */
export function getMacTrackedText(
  behaviors: Pick<BehaviorEntry, 'archivedAt' | 'autoTrackMacApp'>[],
  mergeGapMin: number,
  dayCutoffHour: number,
): string {
  const apps = new Set<string>();
  for (const b of behaviors) if (b.autoTrackMacApp && b.archivedAt == null) apps.add(b.autoTrackMacApp.bundleId);
  return JSON.stringify({ apps: [...apps].sort(), mergeGapMin, dayCutoffHour });
}

/** Shorter leftovers are not logged, as on the Mac (Outbox.minBlock). */
const MIN_LOG_MS = 60_000;

/**
 * Adds one Mac's blocks of one app to a behavior's logs. Time up to `syncedUntil` was handled before, so a log the
 * user deleted doesn't come back. A block that now reaches further back than the mark (the log merge gap was raised,
 * joining it to handled time) adds only its new part. The mark moves to the last block added, not to now: a Mac that
 * was offline sends its blocks late.
 */
export function mergeMacBlocksIntoLogs(
  logs: LogEntry[],
  blocks: MacBlock[],
  syncedUntil: number,
): { logs: LogEntry[]; syncedUntil: number } {
  const known = new Set(logs.map(log => log.id));
  const added: LogEntry[] = [];
  let until = syncedUntil;
  for (const block of [...blocks].sort((a, b) => a.end - b.end)) {
    if (block.end <= until) continue;
    const start = Math.max(block.start, until);
    until = block.end;
    const id = start === block.start ? block.id : `${block.id}+${block.end}`;
    if (known.has(id) || block.end - start < MIN_LOG_MS) continue;
    known.add(id);
    added.push({ id, timestamp: start, endTimestamp: block.end, metadata: {}, source: 'mac-app' });
  }
  return { logs: added.length > 0 ? [...logs, ...added] : logs, syncedUntil: until };
}

/** How far one Mac's time has been turned into logs. */
function macMark(app: AutoTrackMacApp, device = ''): number {
  return app.macMarks?.[device] ?? app.firstSyncedUntil ?? app.syncedUntil;
}

/** Adds every Mac's blocks of the tracked app. Returns the same objects when there is nothing new. */
export function applyMacBlocksToApp(
  logs: LogEntry[],
  blocks: MacBlock[],
  app: AutoTrackMacApp,
): { logs: LogEntry[]; app: AutoTrackMacApp } {
  const byDevice = new Map<string, MacBlock[]>();
  for (const block of blocks) {
    if (block.app !== app.bundleId) continue;
    const list = byDevice.get(block.device ?? '') ?? [];
    list.push(block);
    byDevice.set(block.device ?? '', list);
  }
  let next = logs;
  const marks = { ...app.macMarks };
  let latest = app.syncedUntil;
  let moved = false;
  for (const [device, own] of byDevice) {
    const from = macMark(app, device);
    const result = mergeMacBlocksIntoLogs(next, own, from);
    next = result.logs;
    if (result.syncedUntil === from) continue;
    marks[device] = result.syncedUntil;
    latest = Math.max(latest, result.syncedUntil);
    moved = true;
  }
  if (!moved) return { logs, app };
  return {
    logs: next,
    app: { ...app, syncedUntil: latest, firstSyncedUntil: app.firstSyncedUntil ?? app.syncedUntil, macMarks: marks },
  };
}

/** Whether any behavior has blocks still to turn into logs. */
export function hasNewMacBlocks(
  behaviors: Pick<BehaviorEntry, 'archivedAt' | 'autoTrackMacApp'>[],
  blocks: MacBlock[],
): boolean {
  return behaviors.some(({ archivedAt, autoTrackMacApp: app }) =>
    Boolean(app && archivedAt == null && blocks.some(b => b.app === app.bundleId && b.end > macMark(app, b.device))),
  );
}

/** The `autoTrackMacApp` value to save from the form: a newly picked app fills in its last 7 days, as on the phone. */
export function getAutoTrackMacApp(
  picked: { bundleId: string; label: string } | undefined,
  saved: AutoTrackMacApp | undefined,
  dayCutoffHour: number,
  now = Date.now(),
): AutoTrackMacApp | undefined {
  if (!picked) return undefined;
  if (saved?.bundleId === picked.bundleId) return { ...saved, label: picked.label };
  const weekAgo = toDateString(new Date(now - APP_USAGE_MAX_WINDOW_MS), dayCutoffHour);
  return {
    bundleId: picked.bundleId,
    label: picked.label,
    syncedUntil: getDayStartTimestamp(weekAgo, dayCutoffHour),
  };
}
