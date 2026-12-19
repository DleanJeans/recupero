import type { Muscle } from './behavior';

/** A body measurement Recupero can track: weight, a tape measurement or body fat. */
export interface MeasurementDef {
  id: string;
  name: string;
  /** Stored unit: weight in kg, tape measurements in cm, body fat in %. */
  unit: 'kg' | 'cm' | '%';
  emoji: string;
  /** How to measure it the same way each time. */
  hint?: string;
  /** Which way is progress when you're gaining (muscle measurements up, waist stays). Undefined = follows the weight goal. */
  growsWithGain?: boolean;
  /** Muscles whose last set holds this measurement back until they've recovered. Undefined = none. */
  muscles?: Muscle[];
}

/** One weigh-in or measuring session. Values by measurement id, in the stored unit. */
export interface MeasurementEntry {
  id: string;
  ts: number;
  values: Record<string, number>;
  /** Measurements in `values` taken before their muscles had recovered (pumped). Kept, but left out of changes. */
  early?: string[];
}

export type WeightGoalDirection = 'gain' | 'lose' | 'keep';

export type BodyUnits = 'metric' | 'imperial';

/** How far back the Body screen's chart and changes look, in days. 0 = everything. */
export type MeasurementRange = 30 | 90 | 0;
