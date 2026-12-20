/** Ranks shown instead of level numbers: one rank per level, Lv0 = F, Lv9 and up = SSS+. */
export const RANKS = ['F', 'E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS', 'SSS+'] as const;
export type Rank = (typeof RANKS)[number];

/** Rank colors on the dark card (DJ, 2026-12-03). SSS+ uses the animated gold below. */
export const RANK_COLORS: Record<Rank, string> = {
  F: '#a3a3ad',
  E: '#d4a373',
  D: '#60a5fa',
  C: '#4ade80',
  B: '#e2e8f0',
  A: '#b388ff',
  S: '#f472b6',
  SS: '#fb923c',
  SSS: '#ff5a5a',
  'SSS+': '#fbbf24',
};

/** Gold gradient stops for the SSS+ shimmer. */
export const RANK_GOLD_GRADIENT = ['#fde047', '#f59e0b', '#fff7c2', '#f59e0b', '#fde047'] as const;
/** Text color on the solid gold SSS+ pill. */
export const RANK_GOLD_TEXT = '#3d2600';

export const TOP_RANK: Rank = 'SSS+';

/** The rank without extra plusses: levels above SSS+ share its color and shine. */
function getBaseRank(level: number): Rank {
  if (!Number.isFinite(level)) return RANKS[0];
  const index = Math.max(0, Math.min(RANKS.length - 1, Math.floor(level)));
  return RANKS[index];
}

/** "D" for Lv2, "SSS+" for Lv9, "SSS++" for Lv10, one more "+" for every level above. */
export function getRank(level: number): string {
  const base = getBaseRank(level);
  if (base !== TOP_RANK) return base;
  return base + '+'.repeat(Math.max(0, Math.floor(level) - (RANKS.length - 1)));
}

export function getRankColor(level: number): string {
  return RANK_COLORS[getBaseRank(level)];
}

export function isTopRank(level: number): boolean {
  return getBaseRank(level) === TOP_RANK;
}

/** Screen readers get "Rank D, level 2". */
export function getRankAccessibilityLabel(level: number): string {
  return `Rank ${getRank(level)}, level ${Math.floor(level)}`;
}

/** What the next level-up reaches: the next rank, or "next level" once at SSS+. */
export function getNextRankLabel(level: number): string {
  return isTopRank(level) ? 'next level' : getRank(level + 1);
}
