import type { LogEntry } from '../types/behavior';

export interface RecentFieldValue {
  /** Input text. */
  value: string;
  /** When the newest log with this value was made. */
  at: number;
}

/** Compact age for a pill: "now", "5m", "7h", "1d", "3w", "4mo". */
export function formatShortAgo(at: number, now: number): string {
  const minutes = Math.floor(Math.max(0, now - at) / 60000);
  if (minutes < 2) return 'now';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days}d`;
  if (days < 60) return `${Math.floor(days / 7)}w`;
  return `${Math.floor(days / 30)}mo`;
}

/** Distinct numeric values a field had in the latest logs, newest first. */
export function getRecentFieldValues(logs: readonly LogEntry[] | undefined, key: string, max = 3): RecentFieldValue[] {
  if (!logs?.length) return [];
  const sorted = [...logs].sort((a, b) => b.timestamp - a.timestamp);
  const out: RecentFieldValue[] = [];
  for (const log of sorted) {
    const raw = log.metadata?.[key];
    if (raw == null || raw === '') continue;
    const value = Number(raw);
    if (!Number.isFinite(value)) continue;
    const text = String(Math.round(value * 100) / 100);
    if (!out.some(item => item.value === text)) out.push({ value: text, at: log.timestamp });
    if (out.length >= max) break;
  }
  return out;
}
