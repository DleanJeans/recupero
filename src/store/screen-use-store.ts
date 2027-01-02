import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { ScreenUseDay } from '../types/screen-use';
import { toDateString } from '../utils/date-utils';
import { addScreenUse } from '../utils/screen-use-utils';
import { useSettingsStore } from './settings-store';

export const SCREEN_USE_STORAGE_KEY = 'recupero-screen-use';

interface ScreenUseState {
  days: ScreenUseDay[];
  /** This device's part of each record id; it never syncs. */
  deviceId: string;
  recordOpen: (screenId: string, at: number) => void;
  recordTime: (screenId: string, since: number, ms: number) => void;
}

const visitAt = (screenId: string, at: number, deviceId: string) => ({
  screenId,
  deviceId,
  at,
  day: toDateString(new Date(at), useSettingsStore.getState().dayCutoffHour),
});

/** How often each sidebar screen was opened from the sidebar, and for how long (REC-194). */
export const useScreenUseStore = create<ScreenUseState>()(
  persist(
    set => ({
      days: [],
      deviceId: Math.random().toString(36).slice(2, 10),
      recordOpen: (screenId, at) =>
        set(state => ({ days: addScreenUse(state.days, visitAt(screenId, at, state.deviceId), { opens: 1 }) })),
      recordTime: (screenId, since, ms) =>
        set(state => ({ days: addScreenUse(state.days, visitAt(screenId, since, state.deviceId), { ms }) })),
    }),
    { name: SCREEN_USE_STORAGE_KEY, storage: createJSONStorage(() => AsyncStorage) },
  ),
);
