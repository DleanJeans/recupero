import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** "tabs": one section at a time under a tab bar. "fold": every section folds to a one-line summary. */
export type MealFormLayout = 'tabs' | 'fold';
export type MealFormSection = 'ingredients' | 'macros' | 'recipe' | 'portions';

/** A step's local stopwatch: counts while `startedAt` is set; `elapsedMs` holds the time before the last pause. */
export interface StepStopwatch {
  startedAt?: number;
  elapsedMs: number;
}

interface MealFormUiStore {
  layout: MealFormLayout;
  setLayout: (layout: MealFormLayout) => void;
  tab: MealFormSection;
  setTab: (tab: MealFormSection) => void;
  /** Sections open in the "fold" layout. */
  open: MealFormSection[];
  toggleOpen: (section: MealFormSection) => void;
  /** Stopwatches of recipe steps, by step id. They only count; nothing is logged. */
  stopwatches: Record<string, StepStopwatch>;
  toggleStopwatch: (stepId: string, now: number) => void;
  resetStopwatch: (stepId: string) => void;
}

/** How the Cook a meal screen is laid out, plus its step stopwatches, kept across visits and app restarts. */
export const useMealFormUiStore = create<MealFormUiStore>()(
  persist(
    set => ({
      layout: 'tabs',
      setLayout: layout => set({ layout }),
      tab: 'ingredients',
      setTab: tab => set({ tab }),
      open: ['recipe'],
      toggleOpen: section =>
        set(state => ({
          open: state.open.includes(section) ? state.open.filter(item => item !== section) : [...state.open, section],
        })),
      stopwatches: {},
      toggleStopwatch: (stepId, now) =>
        set(state => {
          const current = state.stopwatches[stepId] ?? { elapsedMs: 0 };
          const next: StepStopwatch =
            current.startedAt != null
              ? { elapsedMs: current.elapsedMs + now - current.startedAt }
              : { startedAt: now, elapsedMs: current.elapsedMs };
          return { stopwatches: { ...state.stopwatches, [stepId]: next } };
        }),
      resetStopwatch: stepId =>
        set(state => {
          const { [stepId]: _removed, ...rest } = state.stopwatches;
          return { stopwatches: rest };
        }),
    }),
    { name: 'meal-form-ui', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
