import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { HealthBarRates, HealthBarSettings, NeedHealthTarget } from '../types/health-bar';
import type { NeedId } from '../types/need';
import { type CardioDay, toCardioDays } from '../utils/cardio-days-utils';
import { DEFAULT_HEALTH_RATES, DEFAULT_HEALTH_SETTINGS } from '../utils/health-bar-utils';

export interface HealthBarsStore extends HealthBarSettings {
  setEnabled: (enabled: boolean) => void;
  setNeedTarget: (needId: NeedId, target: NeedHealthTarget) => void;
  setRates: (patch: Partial<HealthBarRates>) => void;
  resetRates: () => void;
  /** Cardio minutes per day, copied here from the phone's Fitbit sync so the web's health counts them too. */
  cardioDays?: CardioDay[];
  setCardioDays: (azmByDay: Readonly<Record<string, number>>) => void;
}

/** Settings of the Mind and Body health bars. Health itself is replayed from the logs, so nothing else is stored. */
export const useHealthBarsStore = create<HealthBarsStore>()(
  persist(
    set => ({
      ...DEFAULT_HEALTH_SETTINGS,
      setEnabled: enabled => set({ enabled }),
      setNeedTarget: (needId, target) => set(state => ({ needTargets: { ...state.needTargets, [needId]: target } })),
      setRates: patch => set(state => ({ rates: { ...state.rates, ...patch } })),
      resetRates: () => set({ rates: DEFAULT_HEALTH_RATES }),
      setCardioDays: azmByDay => set(state => ({ cardioDays: toCardioDays(azmByDay, state.cardioDays) })),
    }),
    {
      name: 'recupero-health-bars',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      // A rate added in a later version gets its default.
      merge: (persisted, current) => {
        const saved = persisted as Partial<HealthBarSettings> | undefined;
        return { ...current, ...saved, rates: { ...current.rates, ...saved?.rates } };
      },
    },
  ),
);
