import type { NeedId } from './need';

/** Mind = mental health, Body = physical health. */
export type HealthBarId = 'mind' | 'body';

/** Which bar a low need hurts. */
export type NeedHealthTarget = HealthBarId | 'both' | 'off';

/** Every number of the health bars. Rates are HP per hour, always positive; the names say if they hurt or heal. */
export interface HealthBarRates {
  /** Damage while a need is below its craving line. */
  lowPerHour: number;
  /** Damage while a need is below its nudge line. */
  nudgePerHour: number;
  /** Damage while a need is at 0%. */
  emptyPerHour: number;
  /** Damage to both bars per hour that last night's sleep was short, while awake. The saved key is from when it added up. */
  debtPerHour: number;
  /** The most hours one night can count as short. */
  debtMaxHours: number;
  /** Healing of both bars while asleep, up to the sleep target. */
  asleepPerHour: number;
  /** Healing of a bar while awake with none of its needs low and enough sleep last night. */
  calmPerHour: number;
  /** Healing of both bars per minute outside in daylight... */
  sunPerMinute: number;
  /** ...up to this much a day. */
  sunDailyMax: number;
  /** Body damage per workout minute (and per Active Zone Minute)... */
  workoutPerMinute: number;
  /** ...up to this much per workout (and per day of Cardio). */
  workoutMax: number;
  /** Share of the workout cost the next main sleep pays back: target reached, up to an hour short, shorter. */
  paybackFullPct: number;
  paybackNearPct: number;
  paybackShortPct: number;
}

export interface HealthBarSettings {
  enabled: boolean;
  /** Overrides of which bar each need hits. Missing = the default for that need (Mind for your own needs). */
  needTargets: Record<NeedId, NeedHealthTarget>;
  rates: HealthBarRates;
}

export interface HealthWorkout {
  id: string;
  name: string;
  start: number;
  end: number;
  minutes: number;
}

export interface HealthSunStretch {
  start: number;
  end: number;
  /** Start of the day it counts toward, for the daily limit. */
  day: number;
}

export type HealthCauseKind =
  | 'need'
  | 'shortSleep'
  | 'asleep'
  | 'nap'
  | 'calm'
  | 'sunlight'
  | 'workout'
  | 'cardio'
  | 'payback';

/** What one thing did to a bar today. */
export interface HealthCause {
  key: string;
  kind: HealthCauseKind;
  /** HP it moved the bar by. */
  amount: number;
  needId?: NeedId;
  /** Workout name. */
  name?: string;
  /** Minutes slept, outside or trained. */
  minutes?: number;
}

export type HealthLogKind = 'woke' | 'nap' | 'needLow' | 'needBack' | 'workout' | 'cardio' | 'sunlight' | 'gaveIn';

export interface HealthLogEntry {
  key: string;
  ts: number;
  kind: HealthLogKind;
  bars: readonly HealthBarId[];
  needId?: NeedId;
  name?: string;
  minutes?: number;
  /** No known time of day (today's Cardio), so none is shown. */
  untimed?: boolean;
  /** HP moved at that moment. */
  amount?: number;
  /** HP per hour it started. */
  rate?: number;
  /** Hours still short of the sleep target after waking. */
  shortHours?: number;
}

export interface HealthBarState {
  hp: number;
  /** HP lost over the last hour, for the trail on the bar. */
  lostLastHour: number;
  todayChange: number;
  /** HP per hour right now, while awake. */
  ratePerHour: number;
  /** Needs hurting this bar now, worst first. */
  low: Array<{ needId: NeedId; since: number; perHour: number }>;
  /** What moved it today, biggest gain first, biggest loss last. */
  causes: HealthCause[];
}

export interface HealthPoint {
  ts: number;
  mind: number;
  body: number;
}

export interface HealthState {
  mind: HealthBarState;
  body: HealthBarState;
  /** Hours last night was short of the sleep target, less any sleep since. */
  shortHours: number;
  /** Workouts waiting for the next main sleep to pay them back. */
  pending?: { cost: number; name: string; minutes: number; count: number };
  /** Hourly HP over the kept history. */
  points: HealthPoint[];
  log: HealthLogEntry[];
  /** Give-ins and workouts inside the kept history, for chart marks. */
  marks: { giveIns: number[]; workouts: number[] };
  /** The first entry the health was worked out from. Undefined = nothing logged yet. */
  startedAt?: number;
}
