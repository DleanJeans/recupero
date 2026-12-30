import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  buildWakeIndex,
  DEFAULT_WAKE_BONUS_SETTINGS,
  setWakeIndex,
  type WakeBonusSettings,
} from '../utils/wake-bonus-utils';
import { useBehaviorStore } from './behavior-store';
import { useNeedsStore } from './needs-store';
import { useSettingsStore } from './settings-store';

export interface WakeBonusStore extends WakeBonusSettings {
  update: (patch: Partial<WakeBonusSettings>) => void;
}

/** Settings of the wake-up XP bonus. The bonus itself comes from sleep logs, so nothing else is stored. */
export const useWakeBonusStore = create<WakeBonusStore>()(
  persist(
    set => ({
      ...DEFAULT_WAKE_BONUS_SETTINGS,
      update: patch => set(patch),
    }),
    {
      name: 'recupero-wake-bonus',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
    },
  ),
);

/** The settings that change every log's XP, as one key: when it changes, saved levels are re-based. */
export function getWakeBonusRuleKey(): string {
  const { enabled, plateauHours, targetSleepHours } = useWakeBonusStore.getState();
  return enabled ? `on:${plateauHours}:${targetSleepHours}` : 'off';
}

function rebuild() {
  const { enabled, plateauHours, targetSleepHours } = useWakeBonusStore.getState();
  setWakeIndex(
    buildWakeIndex(
      useBehaviorStore.getState().behaviors,
      useNeedsStore.getState().needs.energy,
      { enabled, plateauHours, targetSleepHours },
      useSettingsStore.getState().dayCutoffHour,
    ),
  );
}

let started = false;

/** Keeps the wake index in step with sleep logs, the Brain Energy refills and the settings. Subscriptions run
 *  before React re-renders, so XP read in the next render already uses the new index. */
export function startWakeIndexSync(): void {
  if (started) return;
  started = true;
  rebuild();
  useBehaviorStore.subscribe((state, prev) => {
    if (state.behaviors !== prev.behaviors) rebuild();
  });
  useNeedsStore.subscribe((state, prev) => {
    if (state.needs.energy !== prev.needs.energy) rebuild();
  });
  useWakeBonusStore.subscribe(rebuild);
  useSettingsStore.subscribe((state, prev) => {
    if (state.dayCutoffHour !== prev.dayCutoffHour) rebuild();
  });
}
