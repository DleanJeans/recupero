import AsyncStorage from '@react-native-async-storage/async-storage';
import { v4 as uuidv4 } from 'uuid';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { BodyUnits, MeasurementDef, MeasurementEntry, WeightGoalDirection } from '../types/measurement';
import { cleanValues, DEFAULT_ENABLED_MEASUREMENTS, getLatestWeightKg } from '../utils/measurement-utils';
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
      addEntry: (ts, values) => {
        const clean = cleanValues(values);
        if (Object.keys(clean).length === 0) return undefined;
        const id = uuidv4();
        const entries = [...get().entries, { id, ts, values: clean }].slice(-MAX_ENTRIES);
        set({ entries });
        syncEnergyProfileWeight(entries);
        return id;
      },
      updateEntry: (id, ts, values) => {
        const clean = cleanValues(values);
        const entries =
          Object.keys(clean).length === 0
            ? get().entries.filter(entry => entry.id !== id)
            : get().entries.map(entry => (entry.id === id ? { ...entry, ts, values: clean } : entry));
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
    }),
    {
      name: 'recupero-measurements',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
    },
  ),
);
