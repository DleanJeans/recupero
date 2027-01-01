import type { BehaviorEntry, Category, LogSleepDetails, MetadataField } from '../types/behavior';
import type {
  CustomNeedDef,
  NeedCheckIn,
  NeedConfig,
  NeedEffect,
  NeedId,
  NeedMetadataSource,
  NeedPausedRange,
  NeedRefill,
} from '../types/need';
import { getActiveNeedPause, getActiveWindowStart, getNeedPausedRanges, getPausedMs } from './need-pause-utils';

const MS_PER_HOUR = 3_600_000;

export const NEED_IDS: NeedId[] = [
  'hunger',
  'thirst',
  'hygiene',
  'energy',
  'body',
  'fun',
  'social',
  'comfort',
  'movement',
  'tidiness',
];

export interface NeedInfo {
  id: NeedId;
  emoji: string;
  label: string;
  /** "How hungry are you?" */
  question: string;
  /** Check-in choices from empty to full. */
  checkIns: ReadonlyArray<{ label: string; level: number }>;
  /** Body sensations that count as a check-in at the craving line. */
  bodySensations: readonly string[];
  /** Moods that count as a check-in at the craving line (e.g. Tired lowers Brain Energy). */
  moods?: readonly string[];
  /** Behaviour names that probably refill this need, offered as suggestions. */
  suggest: RegExp;
}

const checkInLevels = (labels: [string, string, string, string, string]) =>
  labels.map((label, index) => ({ label, level: [5, 25, 45, 70, 95][index] }));

export const NEED_INFO: Record<NeedId, NeedInfo> = {
  hunger: {
    id: 'hunger',
    emoji: '🍽️',
    label: 'Hunger',
    question: 'How hungry are you?',
    checkIns: checkInLevels(['Starving', 'Hungry', 'Peckish', 'Satisfied', 'Full']),
    bodySensations: ['hungry'],
    suggest: /breakfast|lunch|dinner|meal|snack|eat/i,
  },
  thirst: {
    id: 'thirst',
    emoji: '💧',
    label: 'Thirst',
    question: 'How thirsty are you?',
    checkIns: checkInLevels(['Parched', 'Thirsty', 'Could drink', 'Fine', 'Quenched']),
    bodySensations: ['thirsty'],
    suggest: /water|tea|coffee|juice|drink|milk|soda|coke|smoothie/i,
  },
  hygiene: {
    id: 'hygiene',
    emoji: '🧼',
    label: 'Hygiene',
    question: 'How clean do you feel?',
    checkIns: checkInLevels(['Gross', 'Grubby', 'Okay', 'Clean', 'Fresh']),
    bodySensations: [],
    suggest: /shower|bath|wash|brush|teeth|shave/i,
  },
  // Brain Energy keeps the old Energy need's id, so its history and learned rate carry over.
  energy: {
    id: 'energy',
    emoji: '🧠',
    label: 'Brain Energy',
    question: 'How alert are you?',
    checkIns: checkInLevels(['Exhausted', 'Drowsy', 'Okay', 'Alert', 'Sharp']),
    bodySensations: ['sleepy'],
    moods: ['tired'],
    // Word boundaries so "Napa cabbage" or "Restaurant" don't count.
    suggest: /\b(sleep|nap|rest)\b/i,
  },
  body: {
    id: 'body',
    emoji: '💪',
    label: 'Body Energy',
    question: 'How much does your body have left?',
    checkIns: checkInLevels(['Spent', 'Heavy', 'Okay', 'Fresh', 'Charged']),
    bodySensations: ['tired'],
    suggest: /\b(sleep|nap|rest|lie down|sit)\b/i,
  },
  fun: {
    id: 'fun',
    emoji: '🎮',
    label: 'Fun',
    question: 'How entertained are you?',
    checkIns: checkInLevels(['Bored', 'Meh', 'Okay', 'Enjoying', 'Blast']),
    bodySensations: [],
    suggest: /game|gaming|movie|film|show|music|guitar|play|hobby|draw|read|fun|party|karaoke/i,
  },
  social: {
    id: 'social',
    emoji: '👥',
    label: 'Social',
    question: 'How connected do you feel?',
    checkIns: checkInLevels(['Isolated', 'Lonely', 'Okay', 'Close', 'Full']),
    bodySensations: [],
    suggest: /call|chat|friend|family|hang ?out|meet|visit|date|dinner with|party|text|message/i,
  },
  comfort: {
    id: 'comfort',
    emoji: '🛋️',
    label: 'Comfort',
    question: 'How comfortable are you?',
    checkIns: checkInLevels(['Aching', 'Stiff', 'Okay', 'Cosy', 'Blissful']),
    bodySensations: ['aches'],
    suggest: /couch|sofa|lie down|lying|relax|stretch|massage|bath|rest|chill/i,
  },
  movement: {
    id: 'movement',
    emoji: '🚶',
    label: 'Movement',
    question: 'How active have you been?',
    checkIns: checkInLevels(['Stuck', 'Sluggish', 'Okay', 'Active', 'Buzzing']),
    bodySensations: [],
    suggest: /walk|run|jog|workout|exercise|gym|stretch|yoga|swim|cycle|bike|pushup|squat|cardio|dance/i,
  },
  tidiness: {
    id: 'tidiness',
    emoji: '🏠',
    label: 'Tidiness',
    question: 'How tidy is your place?',
    checkIns: checkInLevels(['Messy', 'Cluttered', 'Okay', 'Tidy', 'Spotless']),
    bodySensations: [],
    suggest: /clean|tidy|dish|laundry|vacuum|sweep|mop|trash|garbage|declutter|bed|wash/i,
  },
};

export const DEFAULT_NEED_CONFIGS: Record<NeedId, NeedConfig> = {
  hunger: { enabled: true, emptyHours: 8, cravingLine: 30, nudgeLine: 15, refills: {}, learnedFrom: 0 },
  thirst: { enabled: true, emptyHours: 5, cravingLine: 30, nudgeLine: 15, refills: {}, learnedFrom: 0 },
  hygiene: { enabled: true, emptyHours: 36, cravingLine: 30, nudgeLine: 10, refills: {}, learnedFrom: 0 },
  energy: { enabled: true, emptyHours: 16, cravingLine: 25, nudgeLine: 10, refills: {}, learnedFrom: 0 },
  body: { enabled: true, emptyHours: 30, cravingLine: 25, nudgeLine: 10, refills: {}, learnedFrom: 0 },
  fun: { enabled: true, emptyHours: 10, cravingLine: 30, nudgeLine: 15, refills: {}, learnedFrom: 0 },
  social: { enabled: true, emptyHours: 72, cravingLine: 30, nudgeLine: 15, refills: {}, learnedFrom: 0 },
  comfort: { enabled: true, emptyHours: 6, cravingLine: 30, nudgeLine: 15, refills: {}, learnedFrom: 0 },
  movement: { enabled: true, emptyHours: 4, cravingLine: 30, nudgeLine: 15, refills: {}, learnedFrom: 0 },
  tidiness: { enabled: true, emptyHours: 96, cravingLine: 30, nudgeLine: 15, refills: {}, learnedFrom: 0 },
};

/** Calories that take Hunger from empty to full, until the user changes it in Settings. */
export const DEFAULT_HUNGER_FULL_KCAL = 800;
/** Logs older than this don't affect the current level. */
export const NEED_LOOKBACK_MS = 4 * 24 * MS_PER_HOUR;
/** Where the lookback window starts for a need at `now`: time spent paused doesn't use it up. */
export function getNeedLookbackStart(config: Pick<NeedConfig, 'pause' | 'pausedRanges'>, now: number): number {
  return getActiveWindowStart(getNeedPausedRanges(config), NEED_LOOKBACK_MS, now);
}
/** Level assumed before the first known event in the lookback window. */
export const NEED_UNKNOWN_START_LEVEL = 50;
/** Each check-in moves the rate this far toward the rate it implies… */
export const NEED_LEARN_WEIGHT = 0.25;
/** …but never more than this fraction per check-in. */
export const NEED_LEARN_MAX_STEP = 0.15;
/** Check-ins this soon after the last event are too noisy to learn from. */
export const NEED_LEARN_MIN_GAP_MS = 0.5 * MS_PER_HOUR;
export const NEED_MIN_EMPTY_HOURS = 1;
export const NEED_MAX_EMPTY_HOURS = 240;
export const QUIET_START_HOUR = 23;
export const QUIET_END_HOUR = 7;

export function clampLevel(level: number): number {
  return Math.min(100, Math.max(0, level));
}

/** Percentage points lost per hour. */
export function getDecayPerHour(config: Pick<NeedConfig, 'emptyHours'>): number {
  return 100 / config.emptyHours;
}

/** A metadata field that looks like calories, used when Hunger has no source set. */
export function findCalorieField(categories: Category[]): MetadataField | undefined {
  for (const category of categories) {
    const field = category.metadataFields?.find(
      item => /kcal|cal/i.test(item.unit ?? '') || /calor|kcal/i.test(item.label),
    );
    if (field) return field;
  }
  return undefined;
}

export function getNeedMetadataSource(
  needId: NeedId,
  config: NeedConfig,
  categories: Category[],
): NeedMetadataSource | undefined {
  if (config.metadataSource === null) return undefined;
  const withCategories = (fieldKeys: string[], fullAmount: number, categoryFilter?: string[]): NeedMetadataSource => ({
    fieldKey: fieldKeys[0],
    fieldKeys,
    fullAmount,
    ...(categoryFilter?.length ? { categoryFilter } : {}),
    categoryIds: categories
      .filter(
        category =>
          (!categoryFilter?.length || categoryFilter.includes(category.id)) &&
          category.metadataFields?.some(field => fieldKeys.includes(field.key)),
      )
      .map(category => category.id),
  });
  const saved = config.metadataSource;
  if (saved) {
    const keys = getSourceFieldKeys(saved);
    if (keys.length > 0) return withCategories(keys, saved.fullAmount, saved.categoryFilter);
  }
  if (saved !== undefined || needId !== 'hunger') return undefined;
  const field = findCalorieField(categories);
  return field ? withCategories([field.key], DEFAULT_HUNGER_FULL_KCAL) : undefined;
}

/** Every field key of a source. Sources saved with one field have only `fieldKey`. */
export function getSourceFieldKeys(source: Pick<NeedMetadataSource, 'fieldKey' | 'fieldKeys'>): string[] {
  const keys = source.fieldKeys?.length ? source.fieldKeys : source.fieldKey ? [source.fieldKey] : [];
  return [...new Set(keys)];
}

/** Whether the source applies to this behaviour: no category filter, or the behaviour is in one of them. */
export function getSourceForBehavior(
  source: NeedMetadataSource | undefined,
  behavior: Pick<BehaviorEntry, 'categoryId'>,
): NeedMetadataSource | undefined {
  if (!source?.categoryFilter?.length) return source;
  return behavior.categoryId && source.categoryFilter.includes(behavior.categoryId) ? source : undefined;
}

/** A log's value for a source: its fields' positive numbers added up, or undefined when it has none. */
export function getSourceValue(
  source: NeedMetadataSource,
  metadata: Record<string, unknown> | undefined,
): number | undefined {
  let total = 0;
  for (const key of getSourceFieldKeys(source)) {
    const value = metadata?.[key];
    if (typeof value === 'number' && value > 0) total += value;
  }
  return total > 0 ? total : undefined;
}

/** `logId` is the refill's log, or the check-in's id for check-ins and updates. */
export type NeedEvent =
  /**
   * `update` marks a top-up made by hand without a log, which has no behaviour. `startTs` is when a
   * duration refill (e.g. sleep) began: the level counts it at `ts`, charts ramp up from `startTs`.
   */
  | {
      ts: number;
      kind: 'add';
      amount: number;
      behaviorId?: string;
      logId?: string;
      update?: boolean;
      startTs?: number;
      /** A behaviour's side effect (see NeedEffect), not a refill. */
      effect?: boolean;
      /** Time at someone's home (see home-stay-utils.ts): the place's id. */
      stay?: string;
    }
  | { ts: number; kind: 'set'; level: number; behaviorId?: string; checkIn?: boolean; logId?: string }
  /** A "down to" side effect: the level drops to `level` if it is above it, and is never raised. */
  | { ts: number; kind: 'cap'; level: number; behaviorId: string; logId: string; effect: true };

/** The level right after an event. */
export function applyNeedEvent(level: number, event: NeedEvent): number {
  if (event.kind === 'add') return clampLevel(level + event.amount);
  if (event.kind === 'cap') return Math.min(level, clampLevel(event.level));
  return clampLevel(event.level);
}

/** The event a behaviour's side effect adds when one of its logs ends. */
export function getEffectEvent(
  behaviorId: string,
  log: Pick<BehaviorEntry['logs'][number], 'id' | 'timestamp' | 'endTimestamp'>,
  effect: Pick<NeedEffect, 'kind' | 'amount'>,
): NeedEvent {
  const ts = log.endTimestamp ?? log.timestamp;
  if (effect.kind === 'to') return { ts, kind: 'cap', level: effect.amount, behaviorId, logId: log.id, effect: true };
  return { ts, kind: 'add', amount: effect.amount, behaviorId, logId: log.id, effect: true };
}

/** Share of time asleep spent in deep + REM sleep that counts as a normal night (factor 1). */
export const SLEEP_RESTORATIVE_TARGET = 0.4;
export const SLEEP_QUALITY_MIN_FACTOR = 0.8;
export const SLEEP_QUALITY_MAX_FACTOR = 1.1;

/**
 * How well a wearable-tracked sleep refills Energy, from its deep + REM share of time asleep:
 * 0% gives 0.8, the 40% target gives 1, and 60% or more gives 1.1. Sleeps without stage data
 * (manual logs, short naps Fitbit only tracks as asleep/restless) count as 1.
 */
export function getSleepQualityFactor(sleep: LogSleepDetails | undefined): number {
  if (!sleep || sleep.asleepMinutes <= 0) return 1;
  if (sleep.deepMinutes == null && sleep.remMinutes == null) return 1;
  const share = ((sleep.deepMinutes ?? 0) + (sleep.remMinutes ?? 0)) / sleep.asleepMinutes;
  const factor = SLEEP_QUALITY_MIN_FACTOR + (1 - SLEEP_QUALITY_MIN_FACTOR) * (share / SLEEP_RESTORATIVE_TARGET);
  return Math.min(SLEEP_QUALITY_MAX_FACTOR, Math.max(SLEEP_QUALITY_MIN_FACTOR, factor));
}

export interface SleepEnergyScore {
  /** Percentage points this log adds to Energy (can pass 100; the level itself caps at 100%). */
  amount: number;
  /** Time asleep from the wearable, else the log's length. */
  asleepMinutes: number;
  /** Deep + REM share of time asleep, 0-1. Undefined without stage data. */
  restorativeShare?: number;
  factor: number;
}

/** How a timed log scores for Energy under a duration refill, for showing the working in the log list. */
export function getSleepEnergyScore(
  log: BehaviorEntry['logs'][number],
  refill: NeedRefill | undefined,
): SleepEnergyScore | undefined {
  if (refill?.mode !== 'duration') return undefined;
  const event = getRefillEvent('', log, refill, undefined);
  if (event?.kind !== 'add' || log.endTimestamp == null) return undefined;
  const sleep = log.sleep;
  const hasStages = sleep != null && sleep.asleepMinutes > 0 && (sleep.deepMinutes != null || sleep.remMinutes != null);
  return {
    amount: event.amount,
    asleepMinutes: sleep?.asleepMinutes ?? (log.endTimestamp - log.timestamp) / 60_000,
    restorativeShare: hasStages
      ? ((sleep.deepMinutes ?? 0) + (sleep.remMinutes ?? 0)) / sleep.asleepMinutes
      : undefined,
    factor: getSleepQualityFactor(sleep),
  };
}

export function getRefillEvent(
  behaviorId: string,
  log: BehaviorEntry['logs'][number],
  refill: NeedRefill | undefined,
  source: NeedMetadataSource | undefined,
): NeedEvent | undefined {
  // Ingredient logs of a meal batch never fill a need; the batch's own portions do.
  if (log.batchBehaviorId || log.usedInBatchId) return undefined;
  const fromMetadata = source ? getSourceValue(source, log.metadata) : undefined;
  if (source && fromMetadata != null && source.fullAmount > 0) {
    return {
      ts: log.timestamp,
      kind: 'add',
      amount: (fromMetadata / source.fullAmount) * 100,
      behaviorId,
      logId: log.id,
    };
  }
  if (!refill) return undefined;
  if (refill.mode === 'set') return { ts: log.timestamp, kind: 'set', level: 100, behaviorId, logId: log.id };
  if (refill.mode === 'add')
    return { ts: log.timestamp, kind: 'add', amount: refill.amount, behaviorId, logId: log.id };
  if (log.endTimestamp == null || refill.fullMinutes <= 0) return undefined;
  // Wearable sleep logs count only time asleep, so a restless night refills less than its time in bed,
  // and are scaled by how much of it was deep and REM sleep.
  const minutes = log.sleep?.asleepMinutes ?? (log.endTimestamp - log.timestamp) / 60_000;
  return {
    ts: log.endTimestamp,
    kind: 'add',
    amount: (minutes / refill.fullMinutes) * 100 * getSleepQualityFactor(log.sleep),
    behaviorId,
    logId: log.id,
    startTs: log.timestamp,
  };
}

/** A log whose refill the user typed in refills by that many points instead, whatever its setting says. */
export function applyLogAmount(event: NeedEvent | undefined, config: Pick<NeedConfig, 'logAmounts'>) {
  const amount = event?.logId ? config.logAmounts?.[event.logId] : undefined;
  if (!event || amount == null) return event;
  return { ...event, kind: 'add', amount, startTs: event.kind === 'add' ? event.startTs : undefined } as NeedEvent;
}

/** The stock 8h of sleep that fills an Energy need from empty. */
const DEFAULT_SLEEP_FULL_MINUTES = 8 * 60;

type TargetBehavior = Partial<Pick<BehaviorEntry, 'xpEnabled' | 'xpDecay'>>;

/** A stock 8h sleep refill goes by the daily hours set in Edit Behavior instead ("Decay if under 7 hours per 1
 *  days", counting logged hours). Any other amount typed on the need's screen stays. */
export function applyHoursTarget(refill: NeedRefill | undefined, behavior: TargetBehavior): NeedRefill | undefined {
  if (refill?.mode !== 'duration' || refill.fullMinutes !== DEFAULT_SLEEP_FULL_MINUTES) return refill;
  const decay = behavior.xpDecay;
  const daily = decay?.countBy === 'duration' && decay.unit === 'days' && (decay.periodLength ?? 1) === 1;
  if (!behavior.xpEnabled || !daily || !(decay.every > 0)) return refill;
  return { mode: 'duration', fullMinutes: decay.every * 60 };
}

/**
 * How a behaviour refills a need: its own setting, else its category's. A category that has the
 * need's metadata field (e.g. Calorie) refills by that field only, so its 0 kcal behaviours don't count.
 */
export function getBehaviorRefill(
  config: Pick<NeedConfig, 'refills' | 'categoryRefills'>,
  behavior: Pick<BehaviorEntry, 'id' | 'categoryId'> & TargetBehavior,
  source?: NeedMetadataSource,
): NeedRefill | undefined {
  const own = config.refills[behavior.id];
  if (own || !behavior.categoryId) return applyHoursTarget(own, behavior);
  if (source?.categoryIds?.includes(behavior.categoryId)) return undefined;
  return applyHoursTarget(config.categoryRefills?.[behavior.categoryId], behavior);
}

/**
 * Oldest first. Logs saved from the log form are timestamped to the minute, so a refill logged
 * right after a check-in can look up to a minute older than it. Within the same minute a
 * check-in therefore comes before refills, so the refill isn't wiped out by it.
 */
export function compareNeedEvents(a: NeedEvent, b: NeedEvent): number {
  const minuteA = Math.floor(a.ts / 60_000);
  const minuteB = Math.floor(b.ts / 60_000);
  if (minuteA !== minuteB) return minuteA - minuteB;
  const checkInA = a.kind === 'set' && a.checkIn ? 0 : 1;
  const checkInB = b.kind === 'set' && b.checkIn ? 0 : 1;
  return checkInA - checkInB || a.ts - b.ts;
}

/** Id of the stand-in log that a running timer adds, so it never matches a saved log. */
export const TIMER_PREVIEW_LOG_ID = 'timer-preview';

export interface RunningTimerSpan {
  behaviorId: string;
  start: number;
  /** When the timer stopped, or now while it runs. */
  end: number;
}

/**
 * Adds each running timer as a log ending at its `end`, so needs the behaviours refill climb while they run
 * with the same maths as the saved logs. Cancelling a timer removes its log and the level goes back.
 */
export function withTimerLogs(behaviors: BehaviorEntry[], timers: RunningTimerSpan[]): BehaviorEntry[] {
  const spans = timers.filter(timer => timer.end > timer.start);
  if (spans.length === 0) return behaviors;
  return behaviors.map(behavior => {
    const own = spans.filter(span => span.behaviorId === behavior.id);
    if (own.length === 0) return behavior;
    const logs = own.map(span => ({
      id: TIMER_PREVIEW_LOG_ID,
      timestamp: span.start,
      endTimestamp: span.end,
      metadata: {},
    }));
    return { ...behavior, logs: [...behavior.logs, ...logs] };
  });
}

/** Refills and check-ins for one need since `since`, oldest first. */
export function getNeedEvents(
  needId: NeedId,
  config: NeedConfig,
  behaviors: BehaviorEntry[],
  checkIns: NeedCheckIn[],
  source: NeedMetadataSource | undefined,
  since: number,
): NeedEvent[] {
  const events: NeedEvent[] = [];
  for (const behavior of behaviors) {
    const behaviorSource = getSourceForBehavior(source, behavior);
    const refill = getBehaviorRefill(config, behavior, behaviorSource);
    if (!refill && !behaviorSource) continue;
    for (const log of behavior.logs) {
      const end = log.endTimestamp ?? log.timestamp;
      if (end < since) continue;
      const event = applyLogAmount(getRefillEvent(behavior.id, log, refill, behaviorSource), config);
      if (event) events.push(event);
    }
  }
  // Side effects land when a log ends. A running timer's stand-in log doesn't count until it stops.
  for (const behavior of behaviors) {
    const effect = config.effects?.[behavior.id];
    if (!effect) continue;
    for (const log of behavior.logs) {
      if (log.id === TIMER_PREVIEW_LOG_ID || log.batchBehaviorId || log.usedInBatchId) continue;
      if ((log.endTimestamp ?? log.timestamp) < since) continue;
      events.push(getEffectEvent(behavior.id, log, effect));
    }
  }
  for (const checkIn of checkIns) {
    if (checkIn.needId !== needId || checkIn.ts < since) continue;
    if (checkIn.amount != null) {
      events.push({ ts: checkIn.ts, kind: 'add', amount: checkIn.amount, logId: checkIn.id, update: true });
    } else {
      events.push({ ts: checkIn.ts, kind: 'set', level: checkIn.level, checkIn: true, logId: checkIn.id });
    }
  }
  return events.sort(compareNeedEvents);
}

export interface NeedState {
  /** Undefined when nothing is known yet (no refills or check-ins in the lookback window). */
  level?: number;
  /** Level and time right after the last event, which the current level decays from. */
  anchor?: { ts: number; level: number };
  lastRefillAt?: number;
  /** The behaviour logged at `lastRefillAt`, when it was a logged behaviour. */
  lastRefillBehaviorId?: string;
  /** When the latest behaviour side effect landed. */
  lastEffectAt?: number;
}

/** Replays events with a constant decay rate and returns the level at `now`. The level stands still while paused. */
export function simulateNeed(
  events: NeedEvent[],
  decayPerHour: number,
  now: number,
  paused: readonly NeedPausedRange[] = [],
): NeedState {
  /** Time the level fell for between two times: none while paused. */
  const activeMs = (from: number, to: number) => Math.max(0, to - from) - getPausedMs(paused, from, to);
  const past = events.filter(event => event.ts <= now);
  if (past.length === 0) return {};
  let level = NEED_UNKNOWN_START_LEVEL;
  let t = past[0].ts;
  let lastRefillAt: number | undefined;
  let lastRefillBehaviorId: string | undefined;
  let lastEffectAt: number | undefined;
  for (const event of past) {
    level = clampLevel(level - (decayPerHour * activeMs(t, event.ts)) / MS_PER_HOUR);
    level = applyNeedEvent(level, event);
    // Side effects aren't refills.
    const isEffect = event.kind === 'cap' || (event.kind === 'add' && event.effect);
    if (isEffect) lastEffectAt = event.ts;
    else if (event.kind === 'add' || !event.checkIn) {
      lastRefillAt = event.ts;
      lastRefillBehaviorId = event.behaviorId;
    }
    t = Math.max(t, event.ts);
  }
  const anchor = { ts: t, level };
  return {
    level: clampLevel(level - (decayPerHour * activeMs(t, now)) / MS_PER_HOUR),
    anchor,
    lastRefillAt,
    lastRefillBehaviorId,
    lastEffectAt,
  };
}

/**
 * New "hours to empty" after a check-in. The level fell from `anchor.level` to `level`
 * over the time since the anchor, which implies a rate; the stored rate moves part of the
 * way there, capped so one odd day can't swing it.
 */
export function learnEmptyHours(
  emptyHours: number,
  anchor: { ts: number; level: number } | undefined,
  checkIn: { ts: number; level: number },
): number {
  if (!anchor) return emptyHours;
  const elapsedMs = checkIn.ts - anchor.ts;
  if (elapsedMs < NEED_LEARN_MIN_GAP_MS) return emptyHours;
  const rate = 100 / emptyHours;
  const implied = Math.max(0, anchor.level - checkIn.level) / (elapsedMs / MS_PER_HOUR);
  const target = rate + NEED_LEARN_WEIGHT * (implied - rate);
  const next = Math.min(rate * (1 + NEED_LEARN_MAX_STEP), Math.max(rate * (1 - NEED_LEARN_MAX_STEP), target));
  const hours = 100 / next;
  return Math.round(Math.min(NEED_MAX_EMPTY_HOURS, Math.max(NEED_MIN_EMPTY_HOURS, hours)) * 10) / 10;
}

/** When the level reaches `line`, or undefined if it is already at or below it. */
export function getLineCrossingTime(level: number, decayPerHour: number, line: number, now: number) {
  if (level <= line || decayPerHour <= 0) return undefined;
  return now + ((level - line) / decayPerHour) * MS_PER_HOUR;
}

/** Moves a time inside quiet hours (23:00–07:00 local) to the next 07:00. */
export function shiftOutOfQuietHours(ts: number): number {
  const date = new Date(ts);
  const hour = date.getHours();
  if (hour >= QUIET_END_HOUR && hour < QUIET_START_HOUR) return ts;
  const shifted = new Date(date);
  if (hour >= QUIET_START_HOUR) shifted.setDate(shifted.getDate() + 1);
  shifted.setHours(QUIET_END_HOUR, 0, 0, 0);
  return shifted.getTime();
}

export type NeedLevelTone = 'good' | 'low' | 'craving';

export function getNeedLevelTone(level: number, cravingLine: number): NeedLevelTone {
  if (level < cravingLine) return 'craving';
  if (level < 50) return 'low';
  return 'good';
}

function formatHoursMinutes(ms: number): string {
  const totalMinutes = Math.max(1, Math.round(ms / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  if (hours >= 10 || minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

/** "8h 40m" style length for "Empties in …". */
/** "12.5%/h": how many percent a need drops per hour at `emptyHours` from full to empty. */
export function formatDecayPerHour(emptyHours: number): string {
  const perHour = 100 / emptyHours;
  const text = perHour >= 10 ? perHour.toFixed(0) : perHour.toFixed(1).replace(/\.0$/, '');
  return `${text}%/h`;
}

export function formatEmptyHours(emptyHours: number): string {
  return formatHoursMinutes(emptyHours * MS_PER_HOUR);
}

/**
 * How long the running timers take to fill the need to 100: each timer that refills it by duration adds
 * 100 / fullMinutes points a minute, so several together fill it faster.
 */
export function getTimerFullInMs(
  level: number | undefined,
  refills: Array<NeedRefill | undefined>,
): number | undefined {
  if (level == null) return undefined;
  let pointsPerMinute = 0;
  for (const refill of refills) {
    if (refill?.mode === 'duration' && refill.fullMinutes > 0) pointsPerMinute += 100 / refill.fullMinutes;
  }
  if (pointsPerMinute <= 0) return undefined;
  return Math.max(0, ((100 - level) / pointsPerMinute) * 60_000);
}

/** "Full now" or "Full in ~40 min", shown while a timer fills the need. */
export function formatTimerFull(ms: number): string {
  return ms < 30_000 ? 'Full now' : `Full in ~${formatHoursMinutes(ms)}`;
}

/** "Low now", "Low in ~40 min", "Low ~21:30", "Low tomorrow 09:10". */
export function formatNextCraving(
  level: number | undefined,
  config: NeedConfig,
  now: number,
  formatClock: (ts: number) => string,
): string {
  if (level == null) return 'No data yet · tap to check in';
  if (level < config.cravingLine) return 'Low now';
  const at = getLineCrossingTime(level, getDecayPerHour(config), config.cravingLine, now);
  if (at == null) return 'Low now';
  const ms = at - now;
  if (ms < 3 * MS_PER_HOUR) return `Low in ~${formatHoursMinutes(ms)}`;
  const sameDay = new Date(at).toDateString() === new Date(now).toDateString();
  if (sameDay) return `Low ~${formatClock(at)}`;
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (new Date(at).toDateString() === tomorrow.toDateString()) return `Low tomorrow ${formatClock(at)}`;
  return `Low in ~${Math.round(ms / (24 * MS_PER_HOUR))} days`;
}

export function formatRefill(refill: NeedRefill): string {
  if (refill.mode === 'set') return '1 log = Full';
  if (refill.mode === 'add') return `+${Math.round(refill.amount)}%`;
  return `Full after ${formatHoursMinutes(refill.fullMinutes * 60_000)}`;
}

/** Behaviours that refilled this need, most used in the last month first. */
export function getRefillBehaviorIds(
  config: NeedConfig,
  behaviors: BehaviorEntry[],
  source: NeedMetadataSource | undefined,
  now: number,
  limit = 6,
): string[] {
  const since = now - 30 * 24 * MS_PER_HOUR;
  const scored: Array<{ id: string; count: number; mapped: boolean }> = [];
  for (const behavior of behaviors) {
    if (behavior.archivedAt != null) continue;
    const behaviorSource = getSourceForBehavior(source, behavior);
    const mapped = getBehaviorRefill(config, behavior, behaviorSource) != null;
    let count = 0;
    for (const log of behavior.logs) {
      if (log.timestamp < since) continue;
      if (mapped || (behaviorSource && getSourceValue(behaviorSource, log.metadata) != null)) count++;
    }
    if (mapped || count > 0) scored.push({ id: behavior.id, count, mapped });
  }
  return scored
    .sort((a, b) => b.count - a.count || Number(b.mapped) - Number(a.mapped))
    .slice(0, limit)
    .map(item => item.id);
}

/**
 * Behaviours whose names suggest they refill this need. Only offered until the user picks
 * behaviours or categories themselves.
 */
export function getSuggestedRefillIds(needId: NeedId, config: NeedConfig, behaviors: BehaviorEntry[], limit = 3) {
  if (Object.keys(config.refills).length > 0 || Object.keys(config.categoryRefills ?? {}).length > 0) return [];
  const { suggest } = NEED_INFO[needId];
  return behaviors
    .filter(
      behavior => behavior.archivedAt == null && config.refills[behavior.id] == null && suggest.test(behavior.name),
    )
    .sort((a, b) => (b.lastTimestamp ?? 0) - (a.lastTimestamp ?? 0))
    .slice(0, limit)
    .map(behavior => behavior.id);
}

/** A sensible starting refill for a behaviour added to a need. */
export function getDefaultRefill(needId: NeedId): NeedRefill {
  if (needId === 'hygiene') return { mode: 'set' };
  if (needId === 'energy' || needId === 'body') return { mode: 'duration', fullMinutes: 8 * 60 };
  if (needId === 'thirst') return { mode: 'add', amount: 40 };
  if (needId === 'fun') return { mode: 'duration', fullMinutes: 100 };
  if (needId === 'social') return { mode: 'duration', fullMinutes: 100 };
  if (needId === 'comfort') return { mode: 'duration', fullMinutes: 100 };
  if (needId === 'movement') return { mode: 'duration', fullMinutes: 100 };
  if (needId === 'tidiness') return { mode: 'add', amount: 30 };
  return { mode: 'add', amount: 60 };
}

/** Words whose presence in a body sensation's label lowers the need, until the user edits them. */
export const DEFAULT_BODY_WORDS: Partial<Record<string, string>> = {
  hygiene: 'itch, sweat, smell, stink, greasy, oily, sticky, dirty, grimy',
};

/** The need's trigger words as a list: its own setting, else the defaults. */
export function getBodyWords(needId: NeedId, config: Pick<NeedConfig, 'bodyWords'> | undefined): string[] {
  const text = config?.bodyWords ?? DEFAULT_BODY_WORDS[needId] ?? '';
  return text
    .split(/[,;\n]/)
    .map(word => word.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * The need a body sensation points at: built-in ids (Hungry, Thirsty, Tired, Sleepy, Aches), or a trigger word
 * found in its label (e.g. "Face Itch" lowers Hygiene).
 */
export function getNeedIdForBodySensation(
  sensation: string,
  label?: string,
  configs?: Partial<Record<NeedId, Pick<NeedConfig, 'bodyWords'>>>,
): NeedId | undefined {
  const byId = NEED_IDS.find(id => NEED_INFO[id].bodySensations.includes(sensation));
  if (byId || label == null) return byId;
  const lower = label.toLowerCase();
  return NEED_IDS.find(id => getBodyWords(id, configs?.[id]).some(word => lower.includes(word)));
}

const REFILL_CHOICES: NeedRefill[] = [
  { mode: 'add', amount: 15 },
  { mode: 'add', amount: 30 },
  { mode: 'add', amount: 40 },
  { mode: 'add', amount: 60 },
  { mode: 'set' },
  { mode: 'duration', fullMinutes: 8 * 60 },
];

/** The next refill amount when tapping a refill's amount pill. */
export function getNextRefill(refill: NeedRefill): NeedRefill {
  const index = REFILL_CHOICES.findIndex(choice => formatRefill(choice) === formatRefill(refill));
  return REFILL_CHOICES[(index + 1) % REFILL_CHOICES.length];
}

/** Every metadata field across categories, labelled with its category, for picking a need's source. */
export function getMetadataFieldChoices(
  categories: Category[],
  categoryIds?: string[],
): Array<{ field: MetadataField; categoryName: string }> {
  const seen = new Set<string>();
  const choices: Array<{ field: MetadataField; categoryName: string }> = [];
  for (const category of categories) {
    if (categoryIds?.length && !categoryIds.includes(category.id)) continue;
    for (const field of category.metadataFields ?? []) {
      if (seen.has(field.key)) continue;
      seen.add(field.key);
      choices.push({ field, categoryName: category.name });
    }
  }
  return choices;
}

/** The unit all these fields share, or undefined when they differ or have none. */
export function getSharedUnit(fields: MetadataField[]): string | undefined {
  const units = new Set(fields.map(field => field.unit ?? ''));
  const [unit] = [...units];
  return units.size === 1 && unit ? unit : undefined;
}

export function findMetadataField(categories: Category[], key: string): MetadataField | undefined {
  for (const category of categories) {
    const field = category.metadataFields?.find(item => item.key === key);
    if (field) return field;
  }
  return undefined;
}

export const NEED_NUDGE_ID_PREFIX = 'need-nudge:';
export const NEED_NOT_YET_ACTION = 'need-not-yet';
const MIN_NUDGE_LEAD_MS = 60_000;
const MAX_NUDGE_ACTIONS = 2;

export interface NeedNotificationData {
  kind: 'need';
  needId: NeedId;
  behaviorIds: string[];
  [key: string]: unknown;
}

export interface NeedNudgePlan {
  identifier: string;
  needId: NeedId;
  at: number;
  title: string;
  body: string;
  data: NeedNotificationData;
  actions: Array<{ id: string; title: string }>;
}

export interface NeedNudgeInput {
  id: NeedId;
  config: NeedConfig;
  level?: number;
  lastRefillAt?: number;
  /** Name of the behaviour logged at `lastRefillAt`, if known. */
  lastRefillName?: string;
  /** Top refills, best first. */
  refills: Array<{ id: string; name: string }>;
}

function formatAgo(ms: number): string {
  return formatHoursMinutes(ms);
}

/** One scheduled push per need, for when it will cross its nudge line (moved out of quiet hours). */
export function getNeedNudgePlans(needs: NeedNudgeInput[], now: number): NeedNudgePlan[] {
  const plans: NeedNudgePlan[] = [];
  for (const need of needs) {
    if (!need.config.enabled || need.level == null) continue;
    const pause = getActiveNeedPause(need.config, now);
    // Paused until you act or move: no nudge. Paused to a set time: it starts falling again from there.
    if (pause && pause.until == null) continue;
    const from = pause?.until ?? now;
    const crossing = getLineCrossingTime(need.level, getDecayPerHour(need.config), need.config.nudgeLine, from);
    if (crossing == null) continue;
    const at = Math.round(shiftOutOfQuietHours(crossing) / 60_000) * 60_000;
    if (at - now < MIN_NUDGE_LEAD_MS) continue;
    const info = NEED_INFO[need.id];
    const top = need.refills.slice(0, MAX_NUDGE_ACTIONS);
    const lastName = need.lastRefillName?.trim();
    const since =
      need.lastRefillAt == null
        ? `No ${info.label.toLowerCase()} logged yet. `
        : `${formatAgo(at - need.lastRefillAt)} since your last ${lastName || 'top-up'}. `;
    const suggestion = top.length ? `${top.map(item => item.name).join(' or ')}?` : 'Tap to check in.';
    plans.push({
      identifier: `${NEED_NUDGE_ID_PREFIX}${need.id}`,
      needId: need.id,
      at,
      title: `${info.emoji} ${info.label} is down to ${need.config.nudgeLine}%`,
      body: `${since}${suggestion}`,
      data: { kind: 'need', needId: need.id, behaviorIds: top.map(item => item.id) },
      actions: [
        ...top.map(item => ({ id: `log:${item.id}`, title: item.name })),
        { id: NEED_NOT_YET_ACTION, title: 'Not yet' },
      ],
    });
  }
  return plans;
}

/**
 * Needs whose shown "down to N%" push is stale: refilled back above the nudge line (or the need
 * was turned off or paused), so the push can be dismissed from the tray.
 */
export function getRefilledNeedIds(
  needs: Array<Pick<NeedNudgeInput, 'id' | 'config' | 'level'>>,
  now = Date.now(),
): NeedId[] {
  return needs
    .filter(
      need =>
        !need.config.enabled ||
        getActiveNeedPause(need.config, now) != null ||
        (need.level != null && need.level > need.config.nudgeLine),
    )
    .map(need => need.id);
}

export function isNeedNotificationData(data: unknown): data is NeedNotificationData {
  if (data == null || typeof data !== 'object') return false;
  const value = data as Partial<NeedNotificationData>;
  return value.kind === 'need' && typeof value.needId === 'string' && Array.isArray(value.behaviorIds);
}

/** Top-ups offered in the need sheet for refills you didn't log; 100 fills it. */
export const NEED_UPDATE_AMOUNTS: readonly number[] = [10, 25, 50, 100];

/** Hunger top-ups in kcal (Infinity = Full). Converted with the source's full amount. */
export const NEED_UPDATE_KCAL_AMOUNTS: readonly number[] = [100, 250, 500, Number.POSITIVE_INFINITY];

/** Section title over the top-up chips. Kept short so it fits on one line beside the "when" chip. */
export const NEED_UPDATE_QUESTIONS: Record<NeedId, string> = {
  hunger: 'Ate something unlogged?',
  thirst: 'Drank something unlogged?',
  hygiene: 'Washed up, not logged?',
  energy: 'Slept, not logged?',
  body: 'Rested, not logged?',
  fun: 'Had fun, not logged?',
  social: 'Saw someone, not logged?',
  comfort: 'Relaxed, not logged?',
  movement: 'Moved, not logged?',
  tidiness: 'Tidied, not logged?',
};

/** Minutes ago offered in the top-up "when" menu; 0 is Now. */
export const NEED_UPDATE_WHEN_MINUTES: readonly number[] = [0, 30, 60, 120, 240];

/** "Now", "30 min ago" or "2 h ago" for a NEED_UPDATE_WHEN_MINUTES entry. */
export function formatWhenAgo(minutes: number): string {
  if (minutes <= 0) return 'Now';
  return minutes < 60 ? `${minutes} min ago` : `${Math.round(minutes / 60)} h ago`;
}

/**
 * Short label for a picked top-up time: "Now" when unset, "9:40 PM" today, "Yest 9:40 PM",
 * a weekday within the last week ("Tue 9:40 PM"), else "Nov 3 9:40 PM".
 */
export function formatUpdateWhen(ts: number | undefined, now: number, formatClock: (ts: number) => string): string {
  if (ts == null) return 'Now';
  const clock = formatClock(ts);
  const day = new Date(ts);
  const today = new Date(now);
  const startOf = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((startOf(today) - startOf(day)) / 86400000);
  if (days <= 0) return clock;
  if (days === 1) return `Yest ${clock}`;
  if (days < 7) return `${day.toLocaleDateString('en-US', { weekday: 'short' })} ${clock}`;
  return `${day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} ${clock}`;
}

export interface NeedRefillEntry {
  /** Undefined for updates made without a log. */
  behaviorId?: string;
  /** The log's id, or the update's check-in id. */
  logId: string;
  update?: boolean;
  /** A "how do you feel" check-in; only listed for today. */
  checkIn?: boolean;
  /** Time at someone's home: the place's name. */
  placeName?: string;
  /** The amount was typed in by the user instead of the usual refill. */
  custom?: boolean;
  ts: number;
  /** Start and end of a timed log (e.g. app usage). Undefined for instant logs and updates. */
  startTs?: number;
  endTs?: number;
  /** "+45%", "Full" or "Check-in 70%". */
  amountLabel: string;
}

/**
 * Logs that refilled a need on the day `isToday` accepts, newest first. When there are none,
 * the single most recent refill from any day (or nothing if it was never refilled).
 */
export function getNeedRefillHistory(
  config: NeedConfig,
  behaviors: BehaviorEntry[],
  source: NeedMetadataSource | undefined,
  isToday: (ts: number) => boolean,
  updates: NeedCheckIn[] = [],
  /** Unit of the source's field (e.g. "kcal"): top-ups are then labelled in it instead of %. */
  sourceUnit?: string,
  /** Time at people's homes. */
  stays: readonly NeedRefillEntry[] = [],
): { entries: NeedRefillEntry[]; today: boolean } {
  const checkIns: NeedRefillEntry[] = updates
    .filter(entry => entry.amount == null && isToday(entry.ts))
    .map(entry => ({
      logId: entry.id,
      checkIn: true,
      ts: entry.ts,
      amountLabel: `Check-in ${Math.round(entry.level)}%`,
    }));
  const all: NeedRefillEntry[] = updates
    .filter(update => update.amount != null)
    .map(update => ({
      logId: update.id,
      update: true,
      ts: update.ts,
      amountLabel:
        (update.amount ?? 0) >= 100
          ? 'Full'
          : source && source.fullAmount > 0 && /kcal/i.test(sourceUnit ?? '')
            ? `+${Math.round((((update.amount ?? 0) / 100) * source.fullAmount) / 5) * 5} kcal`
            : `+${Math.round(update.amount ?? 0)}%`,
    }));
  for (const behavior of behaviors) {
    const behaviorSource = getSourceForBehavior(source, behavior);
    const refill = getBehaviorRefill(config, behavior, behaviorSource);
    if (!refill && !behaviorSource) continue;
    for (const log of behavior.logs) {
      const event = applyLogAmount(getRefillEvent(behavior.id, log, refill, behaviorSource), config);
      if (!event) continue;
      all.push({
        behaviorId: behavior.id,
        logId: log.id,
        ...(config.logAmounts?.[log.id] != null ? { custom: true } : {}),
        ts: event.ts,
        ...(log.endTimestamp != null && log.endTimestamp > log.timestamp
          ? { startTs: log.timestamp, endTs: log.endTimestamp }
          : {}),
        amountLabel: event.kind === 'add' ? `+${Math.round(event.amount)}%` : 'Full',
      });
    }
  }
  all.push(...stays);
  all.sort((a, b) => b.ts - a.ts);
  const todays = [...all.filter(entry => isToday(entry.ts)), ...checkIns].sort((a, b) => b.ts - a.ts);
  if (todays.length > 0) return { entries: todays, today: true };
  return { entries: all.slice(0, 1), today: false };
}

const BUILT_IN_NEED_COUNT = NEED_IDS.length;
const registeredCustomIds = new Set<NeedId>();
const BUILT_IN_EMOJIS: Record<NeedId, string> = Object.fromEntries(NEED_IDS.map(id => [id, NEED_INFO[id].emoji]));

/** Gives built-in needs the icon the user picked, or their original one when none was picked. */
export function applyBuiltInEmojis(overrides: Record<NeedId, string> | undefined): void {
  for (const [id, original] of Object.entries(BUILT_IN_EMOJIS)) {
    if (NEED_INFO[id]) NEED_INFO[id].emoji = overrides?.[id] || original;
  }
}

export function getBuiltInEmoji(id: NeedId): string | undefined {
  return BUILT_IN_EMOJIS[id];
}

/** Colours offered when making a custom need. */
export const CUSTOM_NEED_COLORS = ['#f472b6', '#c084fc', '#fb923c', '#38bdf8', '#4ade80', '#facc15', '#f87171'];

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Makes the user's own needs known to every lookup table above (NEED_IDS, NEED_INFO, defaults,
 * update questions), replacing the ones registered before. Built-in needs are left alone.
 */
export function registerCustomNeeds(defs: readonly CustomNeedDef[]): void {
  for (const id of registeredCustomIds) {
    delete NEED_INFO[id];
    delete DEFAULT_NEED_CONFIGS[id];
    delete NEED_UPDATE_QUESTIONS[id];
  }
  registeredCustomIds.clear();
  NEED_IDS.length = BUILT_IN_NEED_COUNT;
  for (const def of defs) {
    registeredCustomIds.add(def.id);
    NEED_IDS.push(def.id);
    const name = def.label.toLowerCase();
    NEED_INFO[def.id] = {
      id: def.id,
      emoji: def.emoji,
      label: def.label,
      question: `How is your ${name}?`,
      checkIns: checkInLevels(['Empty', 'Low', 'Okay', 'Good', 'Full']),
      bodySensations: [],
      suggest: new RegExp(escapeRegExp(def.label.trim()) || '$^', 'i'),
    };
    DEFAULT_NEED_CONFIGS[def.id] = {
      enabled: true,
      emptyHours: def.emptyHours,
      cravingLine: 30,
      nudgeLine: 15,
      refills: {},
      learnedFrom: 0,
    };
    NEED_UPDATE_QUESTIONS[def.id] = `Topped up ${name}, not logged?`;
  }
}

/** Puts NEED_IDS in the user's order. Needs missing from the order keep their place after the ones in it. */
export function applyNeedOrder(order: readonly NeedId[] | undefined): void {
  if (!order?.length) return;
  const rank = (id: NeedId) => {
    const index = order.indexOf(id);
    return index === -1 ? order.length : index;
  };
  const sorted = [...NEED_IDS].sort((a, b) => rank(a) - rank(b));
  NEED_IDS.splice(0, NEED_IDS.length, ...sorted);
}

/** A row of the Needs panel: a need, or the Adenosine / Cardio / Sunlight bars. */
export type PanelRowKey = NeedId | 'adenosine' | 'azm' | 'sunlight';

export const PANEL_EXTRA_ROWS = {
  adenosine: { emoji: '🥱', label: 'Adenosine' },
  azm: { emoji: '🫀', label: 'Cardio' },
  sunlight: { emoji: '☀️', label: 'Sunlight' },
} as const;

export const isPanelExtraRow = (key: PanelRowKey): key is keyof typeof PANEL_EXTRA_ROWS => key in PANEL_EXTRA_ROWS;

/**
 * Every panel row in the user's manual order. Adenosine not placed yet goes right after Brain Energy;
 * Cardio and Sunlight not placed yet come last.
 */
export function getPanelOrder(order: readonly string[] | undefined): PanelRowKey[] {
  const energyIndex = NEED_IDS.indexOf('energy');
  const base: PanelRowKey[] = [...NEED_IDS, 'azm', 'sunlight'];
  base.splice(energyIndex === -1 ? NEED_IDS.length : energyIndex + 1, 0, 'adenosine');
  if (!order?.length) return base;
  const rank = (key: PanelRowKey): number => {
    const index = order.indexOf(key);
    if (index === -1 && key === 'adenosine' && order.includes('energy')) return rank('energy') + 0.5;
    return index === -1 ? order.length : index;
  };
  return base.sort((a, b) => rank(a) - rank(b));
}

/** A need that will drop below its craving line later today, if nothing refills it first. */
export interface NeedLowForecast {
  needId: NeedId;
  /** When the level reaches the craving line at the current rate. */
  ts: number;
}

/**
 * Forecast of needs entering the low zone (below their craving line) between `now` and `until`.
 * Needs that are already low are left out, as are paused needs and needs with no known level.
 */
export function getNeedLowForecasts(
  needs: ReadonlyArray<{
    id: NeedId;
    level?: number;
    config: Pick<NeedConfig, 'emptyHours' | 'cravingLine' | 'pause' | 'pausedRanges'>;
  }>,
  now: number,
  until: number,
): NeedLowForecast[] {
  const forecasts: NeedLowForecast[] = [];
  for (const need of needs) {
    if (need.level == null || getActiveNeedPause(need.config, now)) continue;
    const ts = getLineCrossingTime(need.level, getDecayPerHour(need.config), need.config.cravingLine, now);
    if (ts != null && ts <= until) forecasts.push({ needId: need.id, ts });
  }
  return forecasts.sort((a, b) => a.ts - b.ts);
}
