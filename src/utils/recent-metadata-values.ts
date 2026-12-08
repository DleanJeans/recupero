import type { LogEntry } from '../types/behavior';

/** Distinct numeric values a field had in the latest logs, newest first, as input text. */
export function getRecentFieldValues(logs: readonly LogEntry[] | undefined, key: string, max = 3): string[] {
  if (!logs?.length) return [];
  const sorted = [...logs].sort((a, b) => b.timestamp - a.timestamp);
  const out: string[] = [];
  for (const log of sorted) {
    const raw = log.metadata?.[key];
    if (raw == null || raw === '') continue;
    const value = Number(raw);
    if (!Number.isFinite(value)) continue;
    const text = String(Math.round(value * 100) / 100);
    if (!out.includes(text)) out.push(text);
    if (out.length >= max) break;
  }
  return out;
}
