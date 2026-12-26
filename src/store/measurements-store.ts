import AsyncStorage from '@react-native-async-storage/async-storage';
import { v4 as uuidv4 } from 'uuid';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Muscle } from '../types/behavior';
import type { BodyUnits, MeasurementDef, MeasurementEntry, WeightGoalDirection } from '../types/measurement';
import {
  cleanValues,
  DEFAULT_ENABLED_MEASUREMENTS,
  getBothSidesDefs,
  getLatestWeightKg,
  getMeasurementDefs,
} from '../utils/measurement-utils';
import { DEFAULT_RECOVERY_HOURS, getEarlyIds, type RecoveryContext, recheckEarly } from '../utils/muscle-utils';
import { useBehaviorStore } from './behavior-store';
import { useNeedsStore } from './needs-store';

const MAX_ENTRIES = 5000;

export interface MeasurementsStore {
  /** Weigh-ins and measuring sessions, any order. */
  entries: MeasurementEntry[];
  /** Tape measurements shown on the Body screen and in the log sheet, in list order. Weight is always on. */
  enabledIds: string[];
  /** Measurements you added yourself. */
  customDefs: MeasurementDef[];
  goalKg?: number;
  goalDirection: WeightGoalDirection;
  units: BodyUnits;
  /** Hours a tape measurement waits after the last set for its muscles (unless it has its own wait). */
  recoveryHours: number;
  /** Own waits in hours, by measurement id. */
  waitHours: Record<string, number>;
  /** Muscles picked in Body settings, by measurement id, in place of the built-in ones. */
  muscleOverrides: Record<string, Muscle[]>;
  /** Saves a new entry; returns its id, or undefined when every value was empty. */
  addEntry: (ts: number, values: Record<string, number | undefined>) => string | undefined;
  /** Replaces an entry's time and values; an entry left with no values is deleted. */
  updateEntry: (id: string, ts: number, values: Record<string, number | undefined>) => void;
  removeEntry: (id: string) => void;
  /** Removes one value from an entry (e.g. deleting an arm entry keeps that day's weight). */
  removeValue: (entryId: string, measurementId: string) => void;
  setEnabledIds: (ids: string[]) => void;
  addCustomDef: (name: string, unit: MeasurementDef['unit']) => string;
  removeCustomDef: (id: string) => void;
  setGoal: (goalKg: number | undefined, direction: WeightGoalDirection) => void;
  setUnits: (units: BodyUnits) => void;
  setRecovery: (
    recoveryHours: number,
    waitHours: Record<string, number>,
    muscleOverrides: Record<string, Muscle[]>,
  ) => void;
}

/** Readiness context from the workouts and the Body settings (passed in, or the saved ones). */
export function getRecoveryContext(
  settings: Pick<MeasurementsStore, 'recoveryHours' | 'waitHours' | 'muscleOverrides'>,
): RecoveryContext {
  const { behaviors, categories } = useBehaviorStore.getState();
  return {
    behaviors,
    categories,
    muscleOverrides: settings.muscleOverrides ?? {},
    waitHours: settings.waitHours ?? {},
    defaultHours: settings.recoveryHours ?? DEFAULT_RECOVERY_HOURS,
  };
}

/** The tape readings of an entry taken before their muscles had recovered. Undefined when none. */
function earlyFor(
  state: MeasurementsStore,
  ts: number,
  values: Record<string, number>,
  previous?: MeasurementEntry,
): string[] | undefined {
  const ids = Object.keys(values);
  const early = getEarlyIds(ids, entryDefs(state, ids), getRecoveryContext(state), ts);
  // Re-saving a reading at the same time keeps how it was judged; only newly typed values are judged now.
  const result =
    previous && previous.ts === ts
      ? ids.filter(id => (id in previous.values ? previous.early?.includes(id) : early.includes(id)))
      : early;
  return result.length ? result : undefined;
}

/** Definitions for the ids of an entry, including arm and leg readings from before left and right. */
function entryDefs(state: MeasurementsStore, ids: readonly string[]): MeasurementDef[] {
  return [...getMeasurementDefs(state.customDefs), ...getBothSidesDefs(ids, state.customDefs)];
}

function withEarly(entry: MeasurementEntry, early: string[] | undefined): MeasurementEntry {
  const { early: _old, ...rest } = entry;
  return early ? { ...rest, early } : rest;
}

/** The weight in "Your body" (calorie balance) follows the newest weigh-in. */
function syncEnergyProfileWeight(entries: readonly MeasurementEntry[]) {
  const latest = getLatestWeightKg(entries);
  const needs = useNeedsStore.getState();
  const profile = needs.energyProfile;
  if (latest == null || !profile || Math.abs(profile.weightKg - latest) < 0.001) return;
  needs.setEnergyProfile({ ...profile, weightKg: Math.round(latest * 10) / 10 });
}

export const useMeasurementsStore = create<MeasurementsStore>()(
  persist(
    (set, get) => ({
      entries: [],
      enabledIds: [...DEFAULT_ENABLED_MEASUREMENTS],
      customDefs: [],
      goalKg: undefined,
      goalDirection: 'gain',
      units: 'metric',
      recoveryHours: DEFAULT_RECOVERY_HOURS,
      waitHours: {},
      muscleOverrides: {},
      addEntry: (ts, values) => {
        const clean = cleanValues(values);
        if (Object.keys(clean).length === 0) return undefined;
        const id = uuidv4();
        const entry = withEarly({ id, ts, values: clean }, earlyFor(get(), ts, clean));
        const entries = [...get().entries, entry].slice(-MAX_ENTRIES);
        set({ entries });
        syncEnergyProfileWeight(entries);
        return id;
      },
      updateEntry: (id, ts, values) => {
        const clean = cleanValues(values);
        const entries =
          Object.keys(clean).length === 0
            ? get().entries.filter(entry => entry.id !== id)
            : get().entries.map(entry =>
                entry.id === id ? withEarly({ ...entry, ts, values: clean }, earlyFor(get(), ts, clean, entry)) : entry,
              );
        set({ entries });
        syncEnergyProfileWeight(entries);
      },
      removeEntry: id => {
        const entries = get().entries.filter(entry => entry.id !== id);
        set({ entries });
        syncEnergyProfileWeight(entries);
      },
      removeValue: (entryId, measurementId) => {
        const entry = get().entries.find(item => item.id === entryId);
        if (!entry) return;
        const { [measurementId]: _removed, ...rest } = entry.values;
        get().updateEntry(entryId, entry.ts, rest);
      },
      setEnabledIds: ids => set({ enabledIds: ids }),
      addCustomDef: (name, unit) => {
        const id = `custom-${uuidv4()}`;
        set(state => ({
          customDefs: [...state.customDefs, { id, name: name.trim(), unit, emoji: '📏' }],
          enabledIds: [...state.enabledIds, id],
        }));
        return id;
      },
      removeCustomDef: id =>
        set(state => ({
          customDefs: state.customDefs.filter(def => def.id !== id),
          enabledIds: state.enabledIds.filter(item => item !== id),
        })),
      setGoal: (goalKg, direction) => set({ goalKg, goalDirection: direction }),
      setUnits: units => set({ units }),
      setRecovery: (recoveryHours, waitHours, muscleOverrides) => set({ recoveryHours, waitHours, muscleOverrides }),
    }),
    {
      name: 'recupero-measurements',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
    },
  ),
);

// A workout logged, edited or deleted after a measurement changes whether that reading was early.
useBehaviorStore.subscribe((state, previous) => {
  if (state.behaviors === previous.behaviors) return;
  // Loading the saved data isn't a change.
  if (!useBehaviorStore.persist.hasHydrated() || !useMeasurementsStore.persist.hasHydrated()) return;
  const measurements = useMeasurementsStore.getState();
  const { entries } = measurements;
  if (entries.length === 0) return;
  const ids = [...new Set(entries.flatMap(entry => Object.keys(entry.values)))];
  const next = recheckEarly(
    entries,
    entryDefs(measurements, ids),
    previous.behaviors,
    getRecoveryContext(measurements),
  );
  if (next !== entries) useMeasurementsStore.setState({ entries: next });
});
