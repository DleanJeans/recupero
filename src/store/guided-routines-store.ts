import AsyncStorage from '@react-native-async-storage/async-storage';
import { v4 as uuidv4 } from 'uuid';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { GuidedRoutine, GuidedRoutineInput, GuidedRunResult } from '../types/guided-routine';
import { trackEvent } from '../utils/analytics';

export const GUIDED_ROUTINES_STORAGE_KEY = 'recupero-guided-routines';

export interface GuidedRoutinesStore {
  routines: GuidedRoutine[];
  /** The run just finished, until its summary is closed. */
  lastResult: { result: GuidedRunResult; logged: boolean } | null;
  addRoutine: (input: GuidedRoutineInput) => string;
  updateRoutine: (id: string, input: GuidedRoutineInput) => void;
  removeRoutine: (id: string) => void;
  /** The Start screen's switch on an optional step. */
  setStepOn: (id: string, step: 'wake' | 'log', on: boolean) => void;
  /** Keeps the run's summary and remembers which behavior the routine logs. */
  finishRun: (result: GuidedRunResult, logged: boolean, behaviorId?: string) => void;
  clearLastResult: () => void;
}

export const useGuidedRoutinesStore = create<GuidedRoutinesStore>()(
  persist(
    set => ({
      routines: [],
      lastResult: null,
      addRoutine: input => {
        const id = uuidv4();
        set(state => ({ routines: [...state.routines, { ...input, id, createdAt: Date.now() }] }));
        trackEvent('guided_routine_added');
        return id;
      },
      updateRoutine: (id, input) =>
        set(state => ({
          routines: state.routines.map(routine =>
            routine.id === id ? { ...input, id, createdAt: routine.createdAt, lastRunAt: routine.lastRunAt } : routine,
          ),
        })),
      removeRoutine: id =>
        set(state => ({
          routines: state.routines.filter(routine => routine.id !== id),
          lastResult: state.lastResult?.result.routineId === id ? null : state.lastResult,
        })),
      setStepOn: (id, step, on) =>
        set(state => ({
          routines: state.routines.map(routine => {
            if (routine.id !== id) return routine;
            if (step === 'wake') return routine.wake ? { ...routine, wake: { ...routine.wake, on } } : routine;
            return routine.log ? { ...routine, log: { ...routine.log, on } } : routine;
          }),
        })),
      finishRun: (result, logged, behaviorId) =>
        set(state => ({
          lastResult: { result, logged },
          routines: state.routines.map(routine =>
            routine.id === result.routineId
              ? {
                  ...routine,
                  lastRunAt: result.endedAt,
                  ...(behaviorId && routine.log ? { log: { ...routine.log, behaviorId } } : {}),
                }
              : routine,
          ),
        })),
      clearLastResult: () => set({ lastResult: null }),
    }),
    {
      name: GUIDED_ROUTINES_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
    },
  ),
);
