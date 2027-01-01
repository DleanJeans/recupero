import type { IdentityPeriod, IdentityVote } from '../types/identity';
import { MS_PER_DAY, toDateString } from './date-utils';

export const IDENTITY_PERIOD_OPTIONS: ReadonlyArray<{ value: IdentityPeriod; label: string }> = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
  { value: 'all', label: 'All' },
];

export const PERIOD_DAYS = { week: 7, month: 30, year: 365 } as const;
/** Bars of the little strip: days of a week, 3-day steps of a month, months of a year. */
const PERIOD_BARS = { week: 7, month: 10, year: 12 } as const;

/** The share of days, in %, that reaches each rank: F, E, D, C, B, A, S, SS, SSS, SSS+. */
const RANK_SHARES = [0, 10, 20, 35, 50, 65, 75, 85, 95, 100];

export interface PeriodStrength {
  /** Votes given in the period, newest first. */
  votes: IdentityVote[];
  /** Days with at least one vote, out of `of`. */
  days: number;
  of: number;
  percent: number;
  /** Rank level as in rank-utils: 0 = F. */
  level: number;
  /** Share (0..1) of days with a vote in each part of the period, oldest first. */
  bars: number[];
}

/** How strong an identity was over the last 7, 30 or 365 days (today included). Null for all time. */
export function getPeriodStrength(
  votes: readonly IdentityVote[],
  period: IdentityPeriod,
  todayStr: string,
  dayCutoffHour: number,
): PeriodStrength | null {
  if (period === 'all') return null;
  const of = PERIOD_DAYS[period];
  const todayMs = Date.parse(todayStr);
  const ages = new Set<number>();
  const inPeriod = votes.filter(vote => {
    const day = toDateString(new Date(vote.timestamp), dayCutoffHour);
    const age = Math.round((todayMs - Date.parse(day)) / MS_PER_DAY);
    if (age < 0 || age >= of) return false;
    ages.add(age);
    return true;
  });
  const days = ages.size;
  // 100 means every single day, so a nearly full year doesn't round up to it
  const percent = days === of ? 100 : Math.min(99, Math.round((days / of) * 100));
  const count = PERIOD_BARS[period];
  const size = of / count;
  const bars = Array.from({ length: count }, (_, index) => {
    const from = Math.round((count - 1 - index) * size);
    const to = Math.round((count - index) * size);
    let voted = 0;
    for (let age = from; age < to; age++) if (ages.has(age)) voted++;
    return voted / (to - from);
  });
  return { votes: inPeriod, days, of, percent, level: RANK_SHARES.findLastIndex(share => percent >= share), bars };
}
