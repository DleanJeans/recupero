import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { SyncedDeadlockAccount } from '../types/deadlock';
import { DEFAULT_APP_LOG_MERGE_GAP_MIN } from '../utils/app-usage-utils';
import { DEFAULT_AWAY_BAR_SECONDS, DEFAULT_AWAY_POP_SECONDS } from '../utils/away-report-utils';
import { normalizeDayCutoffHour } from '../utils/date-utils';
import { DEFAULT_PROJECT_TIME, type ProjectTimeSettings } from '../utils/project-time-utils';
import { DEFAULT_TOAST_POSITION, type ReminderToastPosition } from '../utils/reminder-toast-utils';
import { DEFAULT_PLACE_DWELL_MIN, GEOFENCE_MIN_RADIUS_M } from '../utils/reminder-utils';
import { LAST_SCREEN } from '../utils/start-screen-utils';

export type TimeFormat = '12h' | '24h';
/** How a numeric date is written and typed. 'auto' follows the device's own order. */
export type DateFormat = 'auto' | 'dmy' | 'mdy' | 'ymd';

interface SettingsStore {
  /** Minutes: app/site logs closer than this join into one log. */
  appLogMergeGapMin: number;
  setAppLogMergeGapMin: (v: number) => void;
  timeFormat: TimeFormat;
  setTimeFormat: (format: TimeFormat) => void;
  dateFormat: DateFormat;
  setDateFormat: (format: DateFormat) => void;
  dayCutoffHour: number;
  setDayCutoffHour: (hour: number) => void;
  hidePrivate: boolean;
  setHidePrivate: (v: boolean) => void;
  hideCategoryNames: boolean;
  /** Routines list: grouped behaviours (e.g. Omachi flavours) as one card, or each behaviour on its own. */
  groupRoutinesBehaviors: boolean;
  setGroupRoutinesBehaviors: (v: boolean) => void;
  setHideCategoryNames: (v: boolean) => void;
  /** Money rewards feature: off hides balances, reward amounts, and money fields. Stored data is kept. */
  moneyRewardsEnabled: boolean;
  setMoneyRewardsEnabled: (v: boolean) => void;
  /** Behaviour screen log list: show the time between logs. */
  showLogGaps: boolean;
  setShowLogGaps: (v: boolean) => void;
  /** Leave the red log cards (lost to decay, or short of the hours target) out of a behavior's log list. */
  hideRedLogs: boolean;
  setHideRedLogs: (v: boolean) => void;
  /** Area (m) every place reminder watches. Android misses geofences much below 100 m, so lower is less reliable. */
  reminderRadiusM: number;
  setReminderRadiusM: (v: number) => void;
  /** Minutes you must stay at a place before an "I enter" reminder fires. 0 = fire immediately. */
  placeDwellMin: number;
  setPlaceDwellMin: (v: number) => void;
  /** Category ids whose Routines view shows the Cook a batch button. null = never chosen (default categories apply). */
  cookBatchCategoryIds: string[] | null;
  setCookBatchCategoryIds: (v: string[]) => void;
  /** App opened by the play button on Shopping tab tasks (after the timer starts). null = just start the timer. */
  shoppingTimerApp: { packageName: string; label: string } | null;
  setShoppingTimerApp: (app: { packageName: string; label: string } | null) => void;
  /** "Add to buy" starts with these. Null = auto-pick Shopee (its installed app / a behavior named Shopee). */
  shoppingDefaultApp: { packageName: string; label: string } | null;
  shoppingDefaultBehaviorId: string | null;
  /** Off = "Add to buy" starts empty. */
  shoppingDefaultsEnabled: boolean;
  setShoppingDefaultApp: (app: { packageName: string; label: string } | null) => void;
  setShoppingDefaultBehaviorId: (id: string | null) => void;
  setShoppingDefaultsEnabled: (v: boolean) => void;
  /** Habit reminders that fire while the app is open show as a toast card instead of a system notification. */
  reminderToastEnabled: boolean;
  setReminderToastEnabled: (v: boolean) => void;
  reminderToastPosition: ReminderToastPosition;
  setReminderToastPosition: (v: ReminderToastPosition) => void;
  /** "While you were away" dialog: seconds each row (and rank pill / need %) takes to pop in. 0 = instant. */
  awayPopSeconds: number;
  setAwayPopSeconds: (v: number) => void;
  /** "While you were away" dialog: seconds the XP and need bars take to drain. 0 = instant. */
  awayBarSeconds: number;
  setAwayBarSeconds: (v: number) => void;
  /** Routines Timeline: Now on top and older logs below (flipped), instead of oldest first. */
  timelineNewestFirst: boolean;
  setTimelineNewestFirst: (v: boolean) => void;
  /** Phone: show the floating "Update ready" pill once an update has downloaded. */
  showUpdatePill: boolean;
  setShowUpdatePill: (v: boolean) => void;
  /** Check for update only downloads; the update applies the next time the app opens instead of restarting now. */
  applyUpdatesOnNextLaunch: boolean;
  setApplyUpdatesOnNextLaunch: (v: boolean) => void;
  /** Phone: open Patch notes after restarting into an update. */
  openPatchNotesAfterUpdate: boolean;
  setOpenPatchNotesAfterUpdate: (v: boolean) => void;
  /** Screen the app opens on: a sidebar screen id, or LAST_SCREEN. This device only. */
  startScreen: string;
  setStartScreen: (v: string) => void;
  /** The Deadlock account every device shares. Undefined = none was ever set up. */
  deadlockAccount?: SyncedDeadlockAccount;
  setDeadlockAccount: (account: SyncedDeadlockAccount) => void;
  /** Project time screen: which behaviors count, names that are the same project, and overlapping logs. */
  projectTime: ProjectTimeSettings;
  setProjectTime: (patch: Partial<ProjectTimeSettings>) => void;
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    set => ({
      appLogMergeGapMin: DEFAULT_APP_LOG_MERGE_GAP_MIN,
      setAppLogMergeGapMin: v => set({ appLogMergeGapMin: v }),
      timeFormat: '12h',
      dateFormat: 'auto',
      dayCutoffHour: 0,
      hidePrivate: false,
      hideCategoryNames: false,
      groupRoutinesBehaviors: true,
      moneyRewardsEnabled: true,
      showLogGaps: true,
      hideRedLogs: false,
      reminderRadiusM: GEOFENCE_MIN_RADIUS_M,
      placeDwellMin: DEFAULT_PLACE_DWELL_MIN,
      cookBatchCategoryIds: null,
      shoppingTimerApp: null,
      shoppingDefaultApp: null,
      shoppingDefaultBehaviorId: null,
      shoppingDefaultsEnabled: true,
      reminderToastEnabled: true,
      reminderToastPosition: DEFAULT_TOAST_POSITION,
      awayPopSeconds: DEFAULT_AWAY_POP_SECONDS,
      awayBarSeconds: DEFAULT_AWAY_BAR_SECONDS,
      timelineNewestFirst: false,
      showUpdatePill: false,
      applyUpdatesOnNextLaunch: true,
      openPatchNotesAfterUpdate: true,
      startScreen: LAST_SCREEN,
      projectTime: DEFAULT_PROJECT_TIME,
      setTimeFormat: format => set({ timeFormat: format }),
      setDateFormat: format => set({ dateFormat: format }),
      setDayCutoffHour: hour => set({ dayCutoffHour: normalizeDayCutoffHour(hour) }),
      setHidePrivate: v => set({ hidePrivate: v }),
      setHideCategoryNames: v => set({ hideCategoryNames: v }),
      setGroupRoutinesBehaviors: v => set({ groupRoutinesBehaviors: v }),
      setMoneyRewardsEnabled: v => set({ moneyRewardsEnabled: v }),
      setShowLogGaps: v => set({ showLogGaps: v }),
      setHideRedLogs: v => set({ hideRedLogs: v }),
      setReminderRadiusM: v => set({ reminderRadiusM: v }),
      setPlaceDwellMin: v => set({ placeDwellMin: v }),
      setCookBatchCategoryIds: v => set({ cookBatchCategoryIds: v }),
      setShoppingTimerApp: app => set({ shoppingTimerApp: app }),
      setShoppingDefaultApp: app => set({ shoppingDefaultApp: app }),
      setShoppingDefaultBehaviorId: id => set({ shoppingDefaultBehaviorId: id }),
      setShoppingDefaultsEnabled: v => set({ shoppingDefaultsEnabled: v }),
      setReminderToastEnabled: v => set({ reminderToastEnabled: v }),
      setReminderToastPosition: v => set({ reminderToastPosition: v }),
      setAwayPopSeconds: v => set({ awayPopSeconds: v }),
      setAwayBarSeconds: v => set({ awayBarSeconds: v }),
      setTimelineNewestFirst: v => set({ timelineNewestFirst: v }),
      setShowUpdatePill: v => set({ showUpdatePill: v }),
      setApplyUpdatesOnNextLaunch: v => set({ applyUpdatesOnNextLaunch: v }),
      setOpenPatchNotesAfterUpdate: v => set({ openPatchNotesAfterUpdate: v }),
      setStartScreen: v => set({ startScreen: v }),
      setDeadlockAccount: account => set({ deadlockAccount: account }),
      setProjectTime: patch => set(state => ({ projectTime: { ...state.projectTime, ...patch } })),
    }),
    {
      name: 'recupero-settings',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
