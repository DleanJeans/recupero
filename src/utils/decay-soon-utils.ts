import type { BehaviorEntry } from '../types/behavior';
import { MS_PER_DAY, MS_PER_MINUTE } from './time-utils';
import {
  type DecayUrgency,
  getDecayUrgency,
  getEffectiveXp,
  getLevelProgress,
  getRankLevel,
  getTimeUntilNextDecay,
  MAX_RANK_LEVEL,
} from './xp-utils';

/** A behavior whose next decay is in its amber or red window ("While you were away" > Decaying soon). */
export interface DecaySoonItem {
  behavior: BehaviorEntry;
  msLeft: number;
  urgency: Exclude<DecayUrgency, 'calm'>;
  /** Effective XP now and right after the next decay. */
  xp: number;
  after: number;
  level: number;
  afterLevel: number;
  /** 0..1 bar fill now, and where the striped "at risk" part starts (same level) or 0 (rank drop). */
  progress: number;
  riskStart: number;
}

/** Behaviors (not undesirable, since decay helps those) whose next decay takes XP and is in the amber
 *  or red window, soonest first. */
export function getDecaySoonItems(
  behaviors: BehaviorEntry[],
  now: number,
  dayCutoffHour = 0,
  hidePrivate = false,
): DecaySoonItem[] {
  const items: DecaySoonItem[] = [];
  for (const behavior of behaviors) {
    if (!behavior.xpEnabled || !behavior.xpDecay || behavior.archivedAt != null) continue;
    if (behavior.type === 'undesirable' || (hidePrivate && behavior.private)) continue;
    const next = getTimeUntilNextDecay(behavior, now, dayCutoffHour);
    if (!next) continue;
    const urgency = getDecayUrgency(next.daysLeft, next.everyDays, next.unit);
    if (urgency === 'calm') continue;
    const msLeft = next.daysLeft * MS_PER_DAY;
    const xp = getEffectiveXp(behavior, now, dayCutoffHour);
    const after = getEffectiveXp(behavior, now + msLeft + MS_PER_MINUTE, dayCutoffHour);
    if (xp - after < 0.5) continue;
    const level = getRankLevel(xp);
    const afterLevel = getRankLevel(after);
    const progress = level >= MAX_RANK_LEVEL ? 1 : getLevelProgress(xp);
    const riskStart = afterLevel < level ? 0 : afterLevel >= MAX_RANK_LEVEL ? 1 : getLevelProgress(after);
    items.push({ behavior, msLeft, urgency, xp, after, level, afterLevel, progress, riskStart });
  }
  return items.sort((a, b) => a.msLeft - b.msLeft);
}
