import type { BehaviorEntry, Category } from '../types/behavior';
import type {
  HealthBarId,
  HealthBarRates,
  HealthBarSettings,
  HealthWorkout,
  NeedHealthTarget,
} from '../types/health-bar';
import type { NeedId } from '../types/need';

/** Settings, labels and inputs of the Mind and Body health bars. The health itself comes from health-replay.ts. */

export const MAX_HEALTH = 1000;
/** Below these the bar turns amber, then red. */
export const HEALTH_GOOD_LINE = 600;
export const HEALTH_LOW_LINE = 250;
export const HEALTH_HISTORY_DAYS = 31;
export const HEALTH_BAR_IDS: readonly HealthBarId[] = ['mind', 'body'];
export const HEALTH_BAR_INFO: Record<HealthBarId, { emoji: string; label: string }> = {
  mind: { emoji: '🧠', label: 'Mind' },
  body: { emoji: '🫀', label: 'Body' },
};

const MS_PER_MINUTE = 60_000;
/** Sets logged closer than this are one workout. */
const WORKOUT_GAP_MS = 30 * MS_PER_MINUTE;
/** A set logged without a duration counts as this long. */
const SET_MINUTES = 2;

export const DEFAULT_HEALTH_RATES: HealthBarRates = {
  lowPerHour: 10,
  nudgePerHour: 20,
  emptyPerHour: 30,
  debtPerHour: 4,
  debtMaxHours: 8,
  asleepPerHour: 25,
  calmPerHour: 8,
  sunPerMinute: 1,
  sunDailyMax: 45,
  workoutPerMinute: 2,
  workoutMax: 120,
  paybackFullPct: 150,
  paybackNearPct: 100,
  paybackShortPct: 50,
};

export const DEFAULT_HEALTH_SETTINGS: HealthBarSettings = {
  enabled: false,
  needTargets: {},
  rates: DEFAULT_HEALTH_RATES,
};

const DEFAULT_NEED_TARGETS: Record<NeedId, NeedHealthTarget> = {
  energy: 'mind',
  fun: 'mind',
  social: 'mind',
  tidiness: 'mind',
  body: 'body',
  hunger: 'body',
  thirst: 'body',
  movement: 'body',
  comfort: 'both',
  hygiene: 'both',
};

const TARGET_CYCLE: readonly NeedHealthTarget[] = ['mind', 'body', 'both', 'off'];
const TARGET_BARS: Record<NeedHealthTarget, readonly HealthBarId[]> = {
  mind: ['mind'],
  body: ['body'],
  both: ['mind', 'body'],
  off: [],
};

export function getNeedHealthTarget(needTargets: HealthBarSettings['needTargets'], needId: NeedId): NeedHealthTarget {
  return needTargets[needId] ?? DEFAULT_NEED_TARGETS[needId] ?? 'mind';
}

export function getNextHealthTarget(target: NeedHealthTarget): NeedHealthTarget {
  return TARGET_CYCLE[(TARGET_CYCLE.indexOf(target) + 1) % TARGET_CYCLE.length];
}

export function getTargetBars(target: NeedHealthTarget): readonly HealthBarId[] {
  return TARGET_BARS[target];
}

export type HealthTone = 'good' | 'low' | 'critical';

export function getHealthTone(hp: number): HealthTone {
  if (hp >= HEALTH_GOOD_LINE) return 'good';
  return hp >= HEALTH_LOW_LINE ? 'low' : 'critical';
}

// ── Inputs ──

/** "Muscles worked" switched on for a behaviour, by itself or through its category. */
export function isWorkoutBehavior(
  behavior: Pick<BehaviorEntry, 'muscles' | 'categoryId'>,
  categories: readonly Pick<Category, 'id' | 'muscles'>[],
): boolean {
  if (behavior.muscles === false) return false;
  if (behavior.muscles) return true;
  return categories.some(category => category.id === behavior.categoryId && category.muscles != null);
}

/** Workouts, oldest first: logs of workout behaviours, with sets close together joined into one. */
export function getHealthWorkouts(
  behaviors: readonly BehaviorEntry[],
  categories: readonly Category[],
  hidePrivate = false,
): HealthWorkout[] {
  const sets: Array<{ behavior: BehaviorEntry; id: string; start: number; end: number }> = [];
  for (const behavior of behaviors) {
    if (!isWorkoutBehavior(behavior, categories)) continue;
    for (const log of behavior.logs) {
      sets.push({ behavior, id: log.id, start: log.timestamp, end: Math.max(log.timestamp, log.endTimestamp ?? 0) });
    }
  }
  sets.sort((a, b) => a.start - b.start);
  const sessions: Array<typeof sets> = [];
  let sessionEnd = Number.NEGATIVE_INFINITY;
  for (const set of sets) {
    if (set.start - sessionEnd <= WORKOUT_GAP_MS) sessions[sessions.length - 1].push(set);
    else {
      sessions.push([set]);
      sessionEnd = set.end;
    }
    sessionEnd = Math.max(sessionEnd, set.end);
  }
  return sessions.map(session => {
    const start = session[0].start;
    const end = Math.max(...session.map(set => set.end));
    const shown = new Set(session.map(set => set.behavior));
    const [first] = shown;
    const category = categories.find(item => item.id === first.categoryId)?.name;
    const sameCategory = [...shown].every(behavior => behavior.categoryId === first.categoryId);
    let name = shown.size === 1 ? first.name : (sameCategory && category) || 'Workout';
    if (hidePrivate && [...shown].some(behavior => behavior.private)) name = 'Workout';
    return {
      id: session[0].id,
      name,
      start,
      end,
      minutes: Math.max((end - start) / MS_PER_MINUTE, session.length * SET_MINUTES),
    };
  });
}
