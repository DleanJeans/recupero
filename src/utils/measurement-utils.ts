import type {
  BodyUnits,
  MeasurementDef,
  MeasurementEntry,
  MeasurementRange,
  WeightGoalDirection,
} from '../types/measurement';

export const WEIGHT_ID = 'weight';
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
const KG_PER_LB = 0.45359237;
const CM_PER_IN = 2.54;

/** Every built-in measurement, in the order the Body screen lists them. */
export const BUILT_IN_MEASUREMENTS: readonly MeasurementDef[] = [
  { id: WEIGHT_ID, name: 'Weight', unit: 'kg', emoji: '⚖️', hint: 'In the morning, after the bathroom, before eating.' },
  {
    id: 'arm-flexed',
    canSplitSides: true,
    name: 'Arm, flexed',
    unit: 'cm',
    emoji: '💪',
    hint: 'Same arm each time, flexed hard, around the widest point.',
    growsWithGain: true,
    muscles: ['biceps', 'triceps'],
  },
  {
    id: 'arm-relaxed',
    canSplitSides: true,
    name: 'Arm, relaxed',
    unit: 'cm',
    emoji: '💪',
    hint: 'Same arm, hanging loose, halfway between shoulder and elbow.',
    growsWithGain: true,
    muscles: ['biceps', 'triceps'],
  },
  {
    id: 'chest',
    name: 'Chest',
    unit: 'cm',
    emoji: '🫁',
    hint: 'Around the nipples, arms down, after breathing out.',
    growsWithGain: true,
    muscles: ['chest'],
  },
  {
    id: 'shoulders',
    name: 'Shoulders',
    unit: 'cm',
    emoji: '🏋️',
    hint: 'Around the widest part of both shoulders, arms down.',
    growsWithGain: true,
    muscles: ['shoulders', 'back'],
  },
  {
    id: 'waist',
    name: 'Waist',
    unit: 'cm',
    emoji: '📏',
    hint: 'At the navel, relaxed, after breathing out.',
    muscles: ['abs'],
  },
  {
    id: 'thigh',
    canSplitSides: true,
    name: 'Thigh',
    unit: 'cm',
    emoji: '🦵',
    hint: 'Same leg, standing, around the widest point.',
    growsWithGain: true,
    muscles: ['quads', 'hamstrings', 'glutes'],
  },
  {
    id: 'calf',
    canSplitSides: true,
    name: 'Calf',
    unit: 'cm',
    emoji: '🦵',
    hint: 'Same leg, standing, around the widest point.',
    growsWithGain: true,
    muscles: ['calves'],
  },
  { id: 'neck', name: 'Neck', unit: 'cm', emoji: '🧣', hint: 'Just below the Adam’s apple.' },
  {
    id: 'hips',
    name: 'Hips',
    unit: 'cm',
    emoji: '📏',
    hint: 'Around the widest part of the buttocks.',
    muscles: ['glutes'],
  },
  {
    id: 'forearm',
    canSplitSides: true,
    name: 'Forearm',
    unit: 'cm',
    emoji: '💪',
    hint: 'Same arm, fist clenched, around the widest point.',
    growsWithGain: true,
    muscles: ['forearms'],
  },
  { id: 'body-fat', name: 'Body fat', unit: '%', emoji: '🧈', hint: 'From the same scale or caliper each time.' },
];

/** Tape measurements switched on until you change the list. */
export const DEFAULT_ENABLED_MEASUREMENTS: readonly string[] = [
  'arm-flexed',
  'chest',
  'shoulders',
  'waist',
  'thigh',
  'calf',
];

export const LEFT_SUFFIX = ':l';
export const RIGHT_SUFFIX = ':r';

/** Replaces each measurement in `splitIds` with a left and a right one (ids "thigh:l" and "thigh:r"). */
export function splitSidedDefs(defs: readonly MeasurementDef[], splitIds: readonly string[]): MeasurementDef[] {
  return defs.flatMap(def => {
    if (!def.canSplitSides || !splitIds.includes(def.id)) return [def];
    return [
      { ...def, id: def.id + LEFT_SUFFIX, baseId: def.id, name: `${def.name}, left`, emoji: '⬅️' },
      { ...def, id: def.id + RIGHT_SUFFIX, baseId: def.id, name: `${def.name}, right`, emoji: '➡️' },
    ];
  });
}

/** Every measurement; the ones in `splitIds` appear as separate left and right measurements. */
/** Limbs are measured left and right until you merge them. */
export const DEFAULT_SPLIT_IDS: readonly string[] = BUILT_IN_MEASUREMENTS.filter(def => def.canSplitSides).map(
  def => def.id,
);

export function getMeasurementDefs(
  custom: readonly MeasurementDef[],
  splitIds: readonly string[] = [],
): MeasurementDef[] {
  return splitSidedDefs([...BUILT_IN_MEASUREMENTS, ...custom], splitIds);
}

/** The enabled tape measurements (never weight), in list order. */
export function getEnabledDefs(
  enabledIds: readonly string[],
  custom: readonly MeasurementDef[],
  splitIds: readonly string[] = [],
): MeasurementDef[] {
  return getMeasurementDefs(custom, splitIds).filter(
    def => def.id !== WEIGHT_ID && (enabledIds.includes(def.id) || (def.baseId && enabledIds.includes(def.baseId))),
  );
}

export interface MeasurementPoint {
  ts: number;
  value: number;
  entryId: string;
  /** Taken before its muscles had recovered (see `MeasurementEntry.early`). */
  early?: boolean;
}

/** One measurement's values over time, oldest first. */
export function getSeries(entries: readonly MeasurementEntry[], id: string): MeasurementPoint[] {
  return entries
    .filter(entry => Number.isFinite(entry.values[id]))
    .map(entry => ({
      ts: entry.ts,
      value: entry.values[id],
      entryId: entry.id,
      ...(entry.early?.includes(id) ? { early: true } : {}),
    }))
    .sort((a, b) => a.ts - b.ts);
}

/** The series without early (pumped) readings, for changes and trends. */
export function withoutEarly(series: readonly MeasurementPoint[]): MeasurementPoint[] {
  return series.filter(point => !point.early);
}

export function getLatest(series: readonly MeasurementPoint[]): MeasurementPoint | undefined {
  return series[series.length - 1];
}

/** Average of the values in the 7 days up to `ts` (the day's swings of water and food even out). */
export function weeklyAverageAt(series: readonly MeasurementPoint[], ts: number): number | undefined {
  const inWeek = series.filter(point => point.ts <= ts && point.ts > ts - WEEK_MS);
  if (inWeek.length === 0) return undefined;
  return inWeek.reduce((sum, point) => sum + point.value, 0) / inWeek.length;
}

/** The 7-day average at each point, for the chart's trend line. */
export function weeklyAverageLine(series: readonly MeasurementPoint[]): Array<{ x: number; y: number }> {
  return series.map(point => ({ x: point.ts, y: weeklyAverageAt(series, point.ts) ?? point.value }));
}

/** When a range starts. 0 = from the first point. */
export function rangeStart(range: MeasurementRange, now: number, series: readonly MeasurementPoint[]): number {
  if (range === 0) return series[0]?.ts ?? now;
  return now - range * DAY_MS;
}

export function pointsInRange(series: readonly MeasurementPoint[], from: number): MeasurementPoint[] {
  return series.filter(point => point.ts >= from);
}

/**
 * Change over the range: latest value minus the value at the range's start (the last point before it, or the
 * first point in it). Undefined with fewer than two points to compare.
 */
export function changeSince(series: readonly MeasurementPoint[], from: number): number | undefined {
  if (series.length < 2) return undefined;
  const before = series.filter(point => point.ts < from);
  const start = before[before.length - 1] ?? series.find(point => point.ts >= from);
  const latest = series[series.length - 1];
  if (!start || start === latest) return undefined;
  return latest.value - start.value;
}

/** Trend per week across the range (least-squares slope, so one heavy day barely moves it), e.g. +0.25 kg. */
export function ratePerWeek(series: readonly MeasurementPoint[], from: number): number | undefined {
  const inRange = pointsInRange(series, from);
  if (inRange.length < 2) return undefined;
  const first = inRange[0];
  const last = inRange[inRange.length - 1];
  if ((last.ts - first.ts) / WEEK_MS < 1) return undefined;
  const xs = inRange.map(point => (point.ts - first.ts) / WEEK_MS);
  const meanX = xs.reduce((sum, x) => sum + x, 0) / xs.length;
  const meanY = inRange.reduce((sum, point) => sum + point.value, 0) / inRange.length;
  let num = 0;
  let den = 0;
  inRange.forEach((point, i) => {
    num += (xs[i] - meanX) * (point.value - meanY);
    den += (xs[i] - meanX) ** 2;
  });
  return den === 0 ? undefined : num / den;
}

/**
 * Whether a change is toward the goal. Muscle measurements grow while gaining; the rest follow the weight's
 * direction. Keep counts small changes as on track. Undefined = no opinion (shown grey).
 */
export function isTowardGoal(
  change: number,
  def: Pick<MeasurementDef, 'id' | 'growsWithGain'>,
  direction: WeightGoalDirection,
): boolean | undefined {
  if (change === 0) return undefined;
  if (def.id === WEIGHT_ID) {
    if (direction === 'gain') return change > 0;
    if (direction === 'lose') return change < 0;
    return undefined;
  }
  if (def.growsWithGain && direction === 'gain') return change > 0;
  if (direction === 'lose' && !def.growsWithGain) return change < 0;
  return undefined;
}

// ── Units ──

export function displayUnit(unit: MeasurementDef['unit'], units: BodyUnits): string {
  if (unit === '%') return '%';
  if (units === 'imperial') return unit === 'kg' ? 'lb' : 'in';
  return unit;
}

/** Stored value (kg, cm, %) to what the screen shows. */
export function toDisplay(value: number, unit: MeasurementDef['unit'], units: BodyUnits): number {
  if (units === 'metric' || unit === '%') return value;
  return unit === 'kg' ? value / KG_PER_LB : value / CM_PER_IN;
}

/** Shown value back to the stored unit. */
export function fromDisplay(value: number, unit: MeasurementDef['unit'], units: BodyUnits): number {
  if (units === 'metric' || unit === '%') return value;
  return unit === 'kg' ? value * KG_PER_LB : value * CM_PER_IN;
}

/** "61.0 kg", "134.5 lb", "33.0 cm" */
export function formatMeasurement(value: number, unit: MeasurementDef['unit'], units: BodyUnits): string {
  return `${toDisplay(value, unit, units).toFixed(1)} ${displayUnit(unit, units)}`;
}

/** "+0.9 kg", "−0.5 cm", "no change" */
export function formatChange(change: number, unit: MeasurementDef['unit'], units: BodyUnits, digits = 1): string {
  const shown = toDisplay(change, unit, units);
  if (Math.abs(shown) < 0.5 * 10 ** -digits) return 'no change';
  return `${shown > 0 ? '+' : '−'}${Math.abs(shown).toFixed(digits)} ${displayUnit(unit, units)}`;
}

/** "today", "yesterday", "9 days ago", or the date past a month. */
export function formatMeasuredAgo(ts: number, now: number): string {
  const startOf = (t: number) => {
    const d = new Date(t);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };
  const days = Math.round((startOf(now) - startOf(ts)) / DAY_MS);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 31) return `${days} days ago`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Parses typed text ("61,2" too) into a number, or undefined. */
export function parseMeasurementInput(text: string): number | undefined {
  const value = Number(text.trim().replace(',', '.'));
  return text.trim() !== '' && Number.isFinite(value) && value > 0 ? value : undefined;
}

/** Steps a weight by ±0.1 in the shown unit and returns the stored kg. */
export function stepWeight(kg: number, delta: number, units: BodyUnits): number {
  const shown = Math.round((toDisplay(kg, 'kg', units) + delta) * 10) / 10;
  return fromDisplay(Math.max(0.1, shown), 'kg', units);
}

/** The newest weigh-in (for "Your body" on the calorie balance), or undefined. */
export function getLatestWeightKg(entries: readonly MeasurementEntry[]): number | undefined {
  return getLatest(getSeries(entries, WEIGHT_ID))?.value;
}

/** Keeps only finite positive values; drops the entry if nothing is left. */
export function cleanValues(values: Record<string, number | undefined>): Record<string, number> {
  const result: Record<string, number> = {};
  for (const [id, value] of Object.entries(values)) {
    if (value != null && Number.isFinite(value) && value > 0) result[id] = Math.round(value * 100) / 100;
  }
  return result;
}
