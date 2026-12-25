import type { AutoTrackMacApp, BehaviorEntry, LogEntry } from '../types/behavior';
import { APP_USAGE_MAX_WINDOW_MS } from './app-usage-utils';
import { getDayStartTimestamp, toDateString } from './date-utils';

/** Finished time in one Mac app, exactly one log. The Mac app names it, so every device adds the same log. */
export interface MacBlock {
  id: string;
  app: string;
  start: number;
  end: number;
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
export function parseMacBlocks(text: unknown, now: number): MacBlock[] {
  return parseList(text).flatMap(({ id, app, start, end }) => {
    if (typeof id !== 'string' || !id.startsWith('mac-') || typeof app !== 'string' || !app) return [];
    if (typeof start !== 'number' || typeof end !== 'number') return [];
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end > now + 60_000) return [];
    return [{ id, app, start, end }];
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

/**
 * Adds one app's blocks to a behavior's logs. Blocks that end at or before `syncedUntil` were handled before, so a
 * log the user deleted doesn't come back. The mark moves to the last block added, not to now: a Mac that was
 * offline sends its blocks late.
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
    if (block.end <= syncedUntil) continue;
    until = Math.max(until, block.end);
    if (known.has(block.id)) continue;
    known.add(block.id);
    added.push({ id: block.id, timestamp: block.start, endTimestamp: block.end, metadata: {}, source: 'mac-app' });
  }
  return { logs: added.length > 0 ? [...logs, ...added] : logs, syncedUntil: until };
}

/** Whether any behavior has blocks still to turn into logs. */
export function hasNewMacBlocks(
  behaviors: Pick<BehaviorEntry, 'archivedAt' | 'autoTrackMacApp'>[],
  blocks: MacBlock[],
): boolean {
  return behaviors.some(({ archivedAt, autoTrackMacApp: app }) =>
    Boolean(app && archivedAt == null && blocks.some(b => b.app === app.bundleId && b.end > app.syncedUntil)),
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
