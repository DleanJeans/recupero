import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { IdentityPeriod, IdentityView } from '../types/identity';
import type { SettingsTab } from '../types/navigation';
import type { PartsView } from '../types/part';
import type { BehaviorSort, DecayOverride } from '../utils/behavior-sort-utils';
import { getNextTurn, type MapTurn } from '../utils/people-map-utils';
import type { SortPlaceChoice } from '../utils/place-sort-utils';
import type { ProjectTimeRange } from '../utils/project-time-utils';

export type TaskSort = 'oldest' | 'heat';
/** Routines screen tabs: the behaviour list or today's log timeline. */
export type HomeTab = 'behaviors' | 'timeline';
/** Social screen tabs: the list of people or the people map. */
export type SocialTab = 'people' | 'map';
/** Social > Map views: the family tree or the friend circle. */
export type SocialMapMode = 'tree' | 'circle';
/** Adenosine screen tabs, under the built-up number. */
export type AdenosineTab = 'graph' | 'sleeps' | 'how';
/** Cues screen tabs: the cues themselves or the reminders. */
export type TaskTab = 'today' | 'shopping' | 'later' | 'done';
/** Metadata tab scope: totals for the selected day, or the last 7 or 30 days against each daily goal. */
export type DayMetadataRange = 'day' | 'week' | 'month';

interface ScreenUiStore {
  /** Routines checklist strip: true shows full cards, false shows slim pills. Resets to pills on app start. */
  checklistStripExpanded: boolean;
  setChecklistStripExpanded: (expanded: boolean) => void;
  homeTab: HomeTab;
  setHomeTab: (tab: HomeTab) => void;
  socialTab: SocialTab;
  setSocialTab: (tab: SocialTab) => void;
  /** The side or group Reach out is narrowed to. Resets on app start. */
  reachOutFilter?: string;
  setReachOutFilter: (filter: string | undefined) => void;
  socialMapMode: SocialMapMode;
  setSocialMapMode: (mode: SocialMapMode) => void;
  /** Which way the family tree is turned, so a wide tree runs down a tall screen. */
  familyTreeTurn: MapTurn;
  turnFamilyTree: () => void;
  /** Inventory place filter open last. */
  inventoryPlace: string;
  /** How the Identity screen draws its bars. */
  identityView: IdentityView;
  setIdentityView: (view: IdentityView) => void;
  /** The days the Identity and Votes screens measure. */
  identityPeriod: IdentityPeriod;
  setIdentityPeriod: (period: IdentityPeriod) => void;
  /** The Parts screen shows the map or the body. */
  partsView: PartsView;
  setPartsView: (view: PartsView) => void;
  setInventoryPlace: (place: string) => void;
  homeSelectedCategoryId: string | null;
  /** Routines > Behaviors order and the decay used to work out XP for it. Resets on app start. */
  homeBehaviorSort: BehaviorSort;
  setHomeBehaviorSort: (sort: BehaviorSort) => void;
  homeDecayOverride: DecayOverride;
  setHomeDecayOverride: (override: DecayOverride) => void;
  resetHomeBehaviorSort: () => void;
  /** Place for the "Most logged here" sort: 'auto' follows the saved place the phone is in. */
  homeSortPlace: SortPlaceChoice;
  setHomeSortPlace: (place: SortPlaceChoice) => void;
  /** Saved place the phone was last found in (null = none or no location access). */
  homeDetectedPlaceId: string | null;
  setHomeDetectedPlaceId: (placeId: string | null) => void;
  setHomeSelectedCategoryId: (id: string | null) => void;
  dayScreenSelectedDate: string | null;
  setDayScreenSelectedDate: (date: string) => void;
  dayScreenMetadataRange: DayMetadataRange;
  setDayScreenMetadataRange: (range: DayMetadataRange) => void;
  taskScreenSelectedDate: string | null;
  setTaskScreenSelectedDate: (date: string) => void;
  taskScreenTab: TaskTab;
  setTaskScreenTab: (tab: TaskTab) => void;
  /** A task ticked while its timer runs: the Timer screen marks it done once the time is logged. */
  pendingTaskFinish: { taskId: string; date: string } | null;
  setPendingTaskFinish: (finish: { taskId: string; date: string } | null) => void;
  taskScreenSort: TaskSort;
  setTaskScreenSort: (sort: TaskSort) => void;
  adenosineTab: AdenosineTab;
  setAdenosineTab: (tab: AdenosineTab) => void;
  /** Settings tab open last. */
  settingsTab: SettingsTab;
  setSettingsTab: (tab: SettingsTab) => void;
  /** Dates on the Project time screens, and how many ranges back (0 = now). Resets on app start. */
  projectTimeRange: ProjectTimeRange;
  projectTimeOffset: number;
  setProjectTimeRange: (range: ProjectTimeRange, offset: number) => void;
}

/**
 * View state of the screens. The tab each screen was left on is saved on this device, so a reload comes back to
 * it; the rest starts over.
 */
export const useScreenUiStore = create<ScreenUiStore>()(
  persist(
    set => ({
      checklistStripExpanded: false,
      setChecklistStripExpanded: expanded => set({ checklistStripExpanded: expanded }),
      homeTab: 'behaviors',
      setHomeTab: tab => set({ homeTab: tab }),
      socialTab: 'people',
      setSocialTab: tab => set({ socialTab: tab }),
      reachOutFilter: undefined,
      setReachOutFilter: reachOutFilter => set({ reachOutFilter }),
      socialMapMode: 'tree',
      setSocialMapMode: mode => set({ socialMapMode: mode }),
      familyTreeTurn: 0,
      turnFamilyTree: () => set(state => ({ familyTreeTurn: getNextTurn(state.familyTreeTurn) })),
      inventoryPlace: '',
      setInventoryPlace: place => set({ inventoryPlace: place }),
      identityView: 'tubes',
      setIdentityView: view => set({ identityView: view }),
      identityPeriod: 'week',
      setIdentityPeriod: identityPeriod => set({ identityPeriod }),
      partsView: 'map',
      setPartsView: partsView => set({ partsView }),
      homeSelectedCategoryId: null,
      homeBehaviorSort: 'recent',
      setHomeBehaviorSort: sort => set({ homeBehaviorSort: sort }),
      homeDecayOverride: 'default',
      setHomeDecayOverride: override => set({ homeDecayOverride: override }),
      resetHomeBehaviorSort: () => set({ homeBehaviorSort: 'recent', homeDecayOverride: 'default' }),
      homeSortPlace: 'auto',
      setHomeSortPlace: place => set({ homeSortPlace: place }),
      homeDetectedPlaceId: null,
      setHomeDetectedPlaceId: placeId => set({ homeDetectedPlaceId: placeId }),
      dayScreenSelectedDate: null,
      dayScreenMetadataRange: 'day',
      taskScreenSelectedDate: null,
      taskScreenTab: 'today',
      setTaskScreenTab: tab => set({ taskScreenTab: tab }),
      pendingTaskFinish: null,
      setPendingTaskFinish: finish => set({ pendingTaskFinish: finish }),
      taskScreenSort: 'oldest',
      setTaskScreenSort: sort => set({ taskScreenSort: sort }),
      adenosineTab: 'graph',
      setAdenosineTab: tab => set({ adenosineTab: tab }),
      settingsTab: 'general',
      setSettingsTab: tab => set({ settingsTab: tab }),
      projectTimeRange: 'all',
      projectTimeOffset: 0,
      setProjectTimeRange: (range, offset) => set({ projectTimeRange: range, projectTimeOffset: offset }),
      setHomeSelectedCategoryId: id => set({ homeSelectedCategoryId: id }),
      setDayScreenSelectedDate: date => set({ dayScreenSelectedDate: date }),
      setDayScreenMetadataRange: range => set({ dayScreenMetadataRange: range }),
      setTaskScreenSelectedDate: date => set({ taskScreenSelectedDate: date }),
    }),
    {
      name: 'screen-ui',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({
        homeTab,
        socialTab,
        socialMapMode,
        familyTreeTurn,
        taskScreenTab,
        settingsTab,
        adenosineTab,
        dayScreenMetadataRange,
        inventoryPlace,
        identityView,
        identityPeriod,
        partsView,
      }) => ({
        homeTab,
        socialTab,
        socialMapMode,
        familyTreeTurn,
        taskScreenTab,
        settingsTab,
        adenosineTab,
        dayScreenMetadataRange,
        inventoryPlace,
        identityView,
        identityPeriod,
        partsView,
      }),
    },
  ),
);
