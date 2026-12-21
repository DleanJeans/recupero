import type { BehaviorEntry, Category, Muscle } from '../types/behavior';
import type { MeasurementDef } from '../types/measurement';
import { formatTime } from './time-utils';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** How long a tape measurement waits after the last set for its muscles, until you change it. */
export const DEFAULT_RECOVERY_HOURS = 48;
export const MIN_RECOVERY_HOURS = 12;
export const MAX_RECOVERY_HOURS = 168;
/** Own waits a measurement can pick in Body settings (undefined = the default). */
export const RECOVERY_HOUR_CHOICES: readonly number[] = [24, 36, 48, 72, 96];

/** Every muscle group, in the order the pickers show them. */
export const MUSCLES: ReadonlyArray<{ id: Muscle; label: string }> = [
  { id: 'chest', label: 'Chest' },
  { id: 'shoulders', label: 'Shoulders' },
  { id: 'back', label: 'Back' },
  { id: 'biceps', label: 'Biceps' },
  { id: 'triceps', label: 'Triceps' },
  { id: 'forearms', label: 'Forearms' },
  { id: 'abs', label: 'Abs' },
  { id: 'glutes', label: 'Glutes' },
  { id: 'quads', label: 'Quads' },
  { id: 'hamstrings', label: 'Hamstrings' },
  { id: 'calves', label: 'Calves' },
];

export function muscleLabel(id: Muscle): string {
  return MUSCLES.find(muscle => muscle.id === id)?.label ?? id;
}

/** "Biceps, Triceps" in picker order; "None" when empty. */
export function formatMuscles(muscles: readonly Muscle[]): string {
  const ordered = MUSCLES.filter(muscle => muscles.includes(muscle.id)).map(muscle => muscle.label);
  return ordered.length ? ordered.join(', ') : 'None';
}

/** Toggles one muscle in a list, keeping picker order. */
export function toggleMuscle(muscles: readonly Muscle[], id: Muscle): Muscle[] {
  const next = muscles.includes(id) ? muscles.filter(item => item !== id) : [...muscles, id];
  return MUSCLES.map(muscle => muscle.id).filter(item => next.includes(item));
}

export type BehaviorMusclesMode = 'inherit' | 'own' | 'off';

/** Which of the behavior form's three choices a saved value is. */
export function getBehaviorMusclesMode(value: BehaviorEntry['muscles']): BehaviorMusclesMode {
  if (value === false) return 'off';
  return value ? 'own' : 'inherit';
}

/** The muscles a behaviour's logs train: its own list, none, or its category's default. */
export function resolveBehaviorMuscles(
  behavior: Pick<BehaviorEntry, 'muscles' | 'categoryId'>,
  categories: readonly Pick<Category, 'id' | 'muscles'>[],
): Muscle[] {
  if (behavior.muscles === false) return [];
  if (behavior.muscles) return behavior.muscles;
  const category = behavior.categoryId ? categories.find(c => c.id === behavior.categoryId) : undefined;
  return category?.muscles ?? [];
}

/** Everything readiness needs: the workouts and Body settings. */
export interface RecoveryContext {
  behaviors: readonly Pick<BehaviorEntry, 'id' | 'name' | 'muscles' | 'categoryId' | 'logs'>[];
  categories: readonly Pick<Category, 'id' | 'muscles'>[];
  /** Muscles picked in Body settings, by measurement id. Missing = the measurement's built-in muscles. */
  muscleOverrides: Readonly<Record<string, Muscle[]>>;
  /** Own wait in hours, by measurement id. Missing = `defaultHours`. */
  waitHours: Readonly<Record<string, number>>;
  defaultHours: number;
}

export function getMeasurementMuscles(
  def: Pick<MeasurementDef, 'id' | 'baseId' | 'muscles'>,
  overrides: Readonly<Record<string, Muscle[]>>,
): Muscle[] {
  return overrides[def.baseId ?? def.id] ?? def.muscles ?? [];
}

export function getWaitHours(defId: string, ctx: Pick<RecoveryContext, 'waitHours' | 'defaultHours'>): number {
  return ctx.waitHours[defId] ?? ctx.defaultHours;
}

/** The last set that trained any of `muscles`, at or before `at`. */
export interface LastSet {
  ts: number;
  behaviorId: string;
  behaviorName: string;
  muscle: Muscle;
}

/** A set ends when its log does (timed logs), so the wait starts after the last rep. */
function setTime(log: BehaviorEntry['logs'][number]): number {
  return log.endTimestamp ?? log.timestamp;
}

export function getLastSet(muscles: readonly Muscle[], ctx: RecoveryContext, at: number): LastSet | undefined {
  if (muscles.length === 0) return undefined;
  let best: LastSet | undefined;
  for (const behavior of ctx.behaviors) {
    const trained = resolveBehaviorMuscles(behavior, ctx.categories).filter(muscle => muscles.includes(muscle));
    if (trained.length === 0) continue;
    for (const log of behavior.logs) {
      const ts = setTime(log);
      if (ts > at || (best && ts <= best.ts)) continue;
      best = { ts, behaviorId: behavior.id, behaviorName: behavior.name, muscle: trained[0] };
    }
  }
  return best;
}

export interface Readiness {
  /** Has muscles to wait for. False = never held back (weight, neck...). */
  tracked: boolean;
  ready: boolean;
  /** When it's ready, if it isn't yet. */
  readyAt?: number;
  /** The set holding it back (or the last one, when ready). */
  lastSet?: LastSet;
}

/** Whether a measurement has recovered at `at`: its muscles' last set plus its wait is behind us. */
export function getReadiness(
  def: Pick<MeasurementDef, 'id' | 'baseId' | 'muscles'>,
  ctx: RecoveryContext,
  at: number,
): Readiness {
  const muscles = getMeasurementMuscles(def, ctx.muscleOverrides);
  if (muscles.length === 0) return { tracked: false, ready: true };
  const lastSet = getLastSet(muscles, ctx, at);
  if (!lastSet) return { tracked: true, ready: true };
  const readyAt = lastSet.ts + getWaitHours(def.baseId ?? def.id, ctx) * HOUR_MS;
  return readyAt > at ? { tracked: true, ready: false, readyAt, lastSet } : { tracked: true, ready: true, lastSet };
}

/** Ids among `ids` that weren't ready at `ts` (a reading then is marked early). */
export function getEarlyIds(
  ids: readonly string[],
  defs: readonly Pick<MeasurementDef, 'id' | 'baseId' | 'muscles'>[],
  ctx: RecoveryContext,
  ts: number,
): string[] {
  return ids.filter(id => {
    const def = defs.find(item => item.id === id);
    return def != null && !getReadiness(def, ctx, ts).ready;
  });
}

export interface ReadinessSummary {
  /** Measurements that wait for muscles. */
  tracked: number;
  readyNow: number;
  /** When every tracked one is ready, if some aren't yet (assuming no more training). */
  allReadyAt?: number;
}

export function summarizeReadiness(
  defs: readonly Pick<MeasurementDef, 'id' | 'baseId' | 'muscles'>[],
  ctx: RecoveryContext,
  now: number,
): ReadinessSummary {
  let tracked = 0;
  let readyNow = 0;
  let allReadyAt: number | undefined;
  for (const def of defs) {
    const readiness = getReadiness(def, ctx, now);
    if (!readiness.tracked) continue;
    tracked += 1;
    if (readiness.ready) readyNow += 1;
    else if (readiness.readyAt != null) allReadyAt = Math.max(allReadyAt ?? 0, readiness.readyAt);
  }
  return { tracked, readyNow, allReadyAt };
}

/** True once any behaviour trains a muscle, so the Body screen starts showing readiness. */
export function hasMuscleTracking(ctx: Pick<RecoveryContext, 'behaviors' | 'categories'>): boolean {
  return ctx.behaviors.some(behavior => resolveBehaviorMuscles(behavior, ctx.categories).length > 0);
}

function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** "today 9:15 PM", "tomorrow 7:10 PM", "Mon 9:15 AM", "Dec 28" (past a week). */
export function formatReadyAt(ts: number, now: number, hour12?: boolean): string {
  const days = Math.round((startOfDay(ts) - startOfDay(now)) / DAY_MS);
  const time = formatTime(ts, hour12);
  if (days <= 0) return `today ${time}`;
  if (days === 1) return `tomorrow ${time}`;
  if (days < 7) return `${new Date(ts).toLocaleDateString('en-US', { weekday: 'short' })} ${time}`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Time left as a short label: "45 min", "22 h", "4 d". */
export function formatTimeLeft(ms: number): string {
  if (ms < HOUR_MS) return `${Math.max(1, Math.ceil(ms / 60000))} min`;
  if (ms < 72 * HOUR_MS) return `${Math.ceil(ms / HOUR_MS)} h`;
  return `${Math.ceil(ms / DAY_MS)} d`;
}

/** Hours since a set, rounded: "26 hours", "1 hour". */
export function formatHoursAgo(ts: number, now: number): string {
  const hours = Math.max(1, Math.round((now - ts) / HOUR_MS));
  return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
}

/** Names of the measurements that a set of these muscles holds back, e.g. "Chest, Shoulders and Arm". */
export function describeHeldMeasurements(
  muscles: readonly Muscle[],
  defs: readonly Pick<MeasurementDef, 'id' | 'name' | 'muscles'>[],
  overrides: Readonly<Record<string, Muscle[]>>,
): string | undefined {
  const names: string[] = [];
  for (const def of defs) {
    if (!getMeasurementMuscles(def, overrides).some(muscle => muscles.includes(muscle))) continue;
    const name = def.name.split(',')[0];
    if (!names.includes(name)) names.push(name);
  }
  if (names.length === 0) return undefined;
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** The Body screen's summary line and its second line, e.g. "2 of 6 ready now" / "All ready Mon 9:15 AM...". */
export function describeSummary(
  summary: ReadinessSummary,
  now: number,
  hour12?: boolean,
): { title: string; sub?: string } {
  if (summary.readyNow >= summary.tracked) {
    return { title: summary.tracked === 1 ? 'Ready to measure' : `All ${summary.tracked} ready to measure` };
  }
  return {
    title: `${summary.readyNow} of ${summary.tracked} ready now`,
    sub:
      summary.allReadyAt != null
        ? `All ready ${formatReadyAt(summary.allReadyAt, now, hour12)}, if you rest until then`
        : undefined,
  };
}

/**
 * The log sheet's note for readings typed before their muscles recovered, e.g. "You trained triceps 26 hours
 * ago (Push-ups), so this arm reading may run high..." Undefined when none.
 */
export function describeEarlyWarning(
  early: ReadonlyArray<{ name: string; readiness: Readiness | undefined }>,
  at: number,
): string | undefined {
  if (early.length === 0) return undefined;
  if (early.length === 1) {
    const { name, readiness } = early[0];
    const set = readiness?.lastSet;
    const lead = set
      ? `You trained ${muscleLabel(set.muscle).toLowerCase()} ${formatHoursAgo(set.ts, at)} ago (${set.behaviorName}), so`
      : 'Its muscles haven’t recovered yet, so';
    return `${lead} this ${name.split(',')[0].toLowerCase()} reading may run high. It’s saved as an early reading: it shows on the chart but doesn’t count toward your change.`;
  }
  const names = early.map(item => item.name.split(',')[0]);
  const list = `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `${list} were trained too recently, so they’re saved as early readings: they show on the chart but don’t count toward your change.`;
}
