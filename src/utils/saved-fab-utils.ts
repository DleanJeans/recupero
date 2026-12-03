/** Most saved-for-later pills shown before the rest collapse into a "+N more" pill. */
export const MAX_SAVED_FABS = 3;
const SHOWN_WHEN_OVERFLOWING = 2;

interface SavedFabSplit<T> {
  /** Pills to show, oldest first, so the newest one sits nearest the Add behavior button. */
  shown: T[];
  /** How many saved logs are hidden behind "+N more". */
  overflow: number;
}

/** Up to 3 saved logs are shown; with more, the 2 newest are shown plus a "+N more" pill. */
export function splitSavedFabs<T extends { savedAt: number }>(pending: T[]): SavedFabSplit<T> {
  const byNewest = [...pending].sort((a, b) => b.savedAt - a.savedAt);
  if (byNewest.length <= MAX_SAVED_FABS) return { shown: byNewest.reverse(), overflow: 0 };
  return {
    shown: byNewest.slice(0, SHOWN_WHEN_OVERFLOWING).reverse(),
    overflow: byNewest.length - SHOWN_WHEN_OVERFLOWING,
  };
}

export type SavedAgeTier = 'fresh' | 'old' | 'stale';

const MS_HOUR = 3600000;
const MS_DAY = 24 * MS_HOUR;

/** Short age for a saved pill: "now", "5m", "2h", "3d", "2w", "3mo". Never wraps: one token. */
export function formatSavedAge(savedAt: number, now: number = Date.now()): string {
  const ms = Math.max(0, now - savedAt);
  if (ms < 60000) return 'now';
  if (ms < MS_HOUR) return `${Math.floor(ms / 60000)}m`;
  if (ms < MS_DAY) return `${Math.floor(ms / MS_HOUR)}h`;
  const days = Math.floor(ms / MS_DAY);
  if (days < 14) return `${days}d`;
  if (days < 60) return `${Math.floor(days / 7)}w`;
  return `${Math.floor(days / 30)}mo`;
}

/** Colour tier: amber under 3 days, orange from 3 days, red from 7 days. */
export function savedAgeTier(savedAt: number, now: number = Date.now()): SavedAgeTier {
  const days = (now - savedAt) / MS_DAY;
  if (days >= 7) return 'stale';
  if (days >= 3) return 'old';
  return 'fresh';
}
