import {
  CommonActions,
  type LinkingOptions,
  NavigationContainer,
  useNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import 'expo-dev-client';
import './src/web/alert-shim';
import './src/web/date-time-picker-shim';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';
import { AppBackgroundHooks } from './src/components/app-background-hooks';
import { ConfettiOverlay } from './src/components/confetti-overlay';
import { DateTimePickerHost } from './src/components/date-time-picker-host';
import { ImageClearHost } from './src/components/image-clear-host';
import { LevelUpHost } from './src/components/level-up/level-up-host';
import { NavFloatingPills } from './src/components/nav-floating-pills';
import { NeedFillOverlayHost } from './src/components/need-fill-overlay-host';
import { EffectPromptHost } from './src/components/needs/effect-prompt-host';
import { ProjectUnlockHost } from './src/components/project-unlock-host';
import { ReminderToastHost } from './src/components/reminder-toast-host';
import { ScreenPreviewPill } from './src/components/screen-preview-pill';
import { PhoneRail } from './src/components/sidebar/phone-rail';
import { SideNav } from './src/components/sidebar/side-nav';
import { SideNavShownContext } from './src/components/sidebar/side-nav-shown-context';
import { SidebarPanel } from './src/components/sidebar/sidebar-panel';
import { Text } from './src/components/text';
import { WakeBonusSheet } from './src/components/wake-bonus-sheet';
import {
  DEFAULT_ROUTE,
  getActiveSidebarId,
  isSidebarRoute,
  type SidebarRoute,
  type SidebarScreen,
} from './src/data/sidebar-screens';
import { useAppFonts } from './src/hooks/use-app-fonts';
import { useAwayReportNavigation } from './src/hooks/use-away-report-navigation';
import { useDeferredSidebarNavigation } from './src/hooks/use-deferred-sidebar-navigation';
import { useNavLayout } from './src/hooks/use-nav-layout';
import { useRestoredNavState } from './src/hooks/use-restored-nav-state';
import { useScreenUseTracking } from './src/hooks/use-screen-use-tracking';
import { useSidebarWidth } from './src/hooks/use-sidebar-width';
import { AdenosineScreen } from './src/screens/adenosine-screen';
import { AwayReportScreen } from './src/screens/away-report-screen';
import { BehaviorFormScreen } from './src/screens/behavior-form-screen';
import { BehaviorScreen } from './src/screens/behavior-screen';
import { BodyLogScreen } from './src/screens/body-log-screen';
import { CategoryFormScreen } from './src/screens/category-form-screen';
import { ChatsProjectsScreen } from './src/screens/chats-projects-screen';
import { CheckInScreen } from './src/screens/check-in-screen';
import { ChecklistFormScreen } from './src/screens/checklist-form-screen';
import { ChecklistRunScreen } from './src/screens/checklist-run-screen';
import { CravingsScreen } from './src/screens/cravings-screen';
import { CueActivityScreen } from './src/screens/cue-activity-screen';
import { CueFormScreen } from './src/screens/cue-form-screen';
import { CueLogsScreen } from './src/screens/cue-logs-screen';
import { CuesScreen } from './src/screens/cues-screen';
import { DashboardScreen } from './src/screens/dashboard-screen';
import { DayScreen } from './src/screens/day-screen';
import { DetectedNamesScreen } from './src/screens/detected-names-screen';
import { FridgeScreen } from './src/screens/fridge-screen';
import { GuidedFormScreen } from './src/screens/guided-form-screen';
import { GuidedRunScreen } from './src/screens/guided-run-screen';
import { GuidedScreen } from './src/screens/guided-screen';
import { HealthBarsSettingsScreen } from './src/screens/health-bars-settings-screen';
import { HealthScreen } from './src/screens/health-screen';
import { HomeScreen } from './src/screens/home-screen';
import { IdentityFormScreen } from './src/screens/identity-form-screen';
import { IdentityScreen } from './src/screens/identity-screen';
import { IdentityVotesScreen } from './src/screens/identity-votes-screen';
import { InventoryItemScreen } from './src/screens/inventory-item-screen';
import { InventoryScreen } from './src/screens/inventory-screen';
import { JournalScreen } from './src/screens/journal-screen';
import { LocationEditScreen } from './src/screens/location-edit-screen';
import { MealBatchFormScreen } from './src/screens/meal-batch-form-screen';
import { MealFormScreen } from './src/screens/meal-form-screen';
import { MeasurementScreen } from './src/screens/measurement-screen';
import { MeasurementsScreen } from './src/screens/measurements-screen';
import { MoneyLogScreen } from './src/screens/money-log-screen';
import { MoodScreen } from './src/screens/mood-screen';
import { NamesScreen } from './src/screens/names-screen';
import { NamesTimeScreen } from './src/screens/names-time-screen';
import { NeedScreen } from './src/screens/need-screen';
import { NeedsHistoryScreen } from './src/screens/needs-history-screen';
import { NeedsScreen } from './src/screens/needs-screen';
import { NeedsSettingsScreen } from './src/screens/needs-settings-screen';
import { PartCheckInScreen } from './src/screens/part-check-in-screen';
import { PartFormScreen } from './src/screens/part-form-screen';
import { PartMeetScreen } from './src/screens/part-meet-screen';
import { PartScreen } from './src/screens/part-screen';
import { PartsScreen } from './src/screens/parts-screen';
import { PatchNotesScreen } from './src/screens/patch-notes-screen';
import { PersonScreen } from './src/screens/person-screen';
import { PlacesScreen } from './src/screens/places-screen';
import { ProjectFormScreen } from './src/screens/project-form-screen';
import { ProjectNodeFormScreen } from './src/screens/project-node-form-screen';
import { ProjectTimeDetailScreen } from './src/screens/project-time-detail-screen';
import { ProjectTimeScreen } from './src/screens/project-time-screen';
import { ProjectTreeScreen } from './src/screens/project-tree-screen';
import { ProjectsScreen } from './src/screens/projects-screen';
import { RemindersScreen } from './src/screens/reminders-screen';
import { RideItOutScreen } from './src/screens/ride-it-out-screen';
import { ScreenUseScreen } from './src/screens/screen-use-screen';
import { SettingsScreen } from './src/screens/settings-screen';
import { SharedPhotoScreen } from './src/screens/shared-photo-screen';
import { ShopScreen } from './src/screens/shop-screen';
import { SocialScreen } from './src/screens/social-screen';
import { SunlightScreen } from './src/screens/sunlight-screen';
import { TaskScreen } from './src/screens/task-screen';
import { TidinessScreen } from './src/screens/tidiness-screen';
import { TimerScreen } from './src/screens/timer-screen';
import { UrgeScreen } from './src/screens/urge-screen';
import { useAdenosineStore } from './src/store/adenosine-store';
import { useAwayStore } from './src/store/away-store';
import { useBehaviorStore } from './src/store/behavior-store';
import { useCheckInStore } from './src/store/checkin-store';
import { useChecklistsStore } from './src/store/checklists-store';
import { useCravingsStore } from './src/store/cravings-store';
import { useCuesStore } from './src/store/cues-store';
import { useDashboardsStore } from './src/store/dashboards-store';
import { useDeadlockStore } from './src/store/deadlock-store';
import { useGuidedRoutinesStore } from './src/store/guided-routines-store';
import { useHealthBarsStore } from './src/store/health-bars-store';
import { useHealthStore } from './src/store/health-store';
import { useIdentitiesStore } from './src/store/identities-store';
import { useInventoryStore } from './src/store/inventory-store';
import { useJournalStore } from './src/store/journal-store';
import { useLevelUpStore } from './src/store/level-up-store';
import { useMeasurementsStore } from './src/store/measurements-store';
import { useNameTrackingStore } from './src/store/name-tracking-store';
import { useNeedsStore } from './src/store/needs-store';
import { usePartsStore } from './src/store/parts-store';
import { usePeopleStore } from './src/store/people-store';
import { usePlaceVisitsStore } from './src/store/place-visits-store';
import { useProjectsStore } from './src/store/projects-store';
import { useScreenPreviewStore } from './src/store/screen-preview-store';
import { useScreenUiStore } from './src/store/screen-ui-store';
import { useScreenUseStore } from './src/store/screen-use-store';
import { useSettingsStore } from './src/store/settings-store';
import { useShopStore } from './src/store/shop-store';
import { useSidebarStore } from './src/store/sidebar-store';
import { useSidebarUiStore } from './src/store/sidebar-ui-store';
import { useSunlightStore } from './src/store/sunlight-store';
import { useTidinessStore } from './src/store/tidiness-store';
import { hasRunningTimer, useTimerStore } from './src/store/timer-store';
import { useUpNextStore } from './src/store/up-next-store';
import { startWakeIndexSync, useWakeBonusStore } from './src/store/wake-bonus-store';
import type { RootStackParamList, SettingsTab } from './src/types/navigation';
import { trackScreen } from './src/utils/analytics';
import { startCloudSync } from './src/utils/cloud-sync';
import { Colors } from './src/utils/colors';
import { formatDocumentTitle } from './src/utils/document-title-utils';
import { saveLastScreen } from './src/utils/last-screen-storage';
import { SIDEBAR_DEFAULT_WIDTH, shouldShowSideNav, sideNavWidth } from './src/utils/nav-layout-utils';
import { startAnalytics } from './src/utils/posthog-client';
import { EDGE_SWIPE_SCREEN_OPTIONS, getSlideUpScreenOptions } from './src/utils/slide-up-screen-options';
import { routesWithTabOnTop } from './src/utils/tab-stack-utils';
import { consumeOpenPatchNotesFlag } from './src/utils/update-utils';
import { saveWebNavState } from './src/utils/web-nav-state-utils';
import { registerOfflineCache } from './src/utils/web-offline';

const Stack = createNativeStackNavigator<RootStackParamList>();
/** Screens buried in the stack stop redrawing until they come back on top (the one just below keeps drawing, so a
 *  sliding sheet still shows it live). */
const STACK_SCREEN_OPTIONS = { headerShown: false, freezeOnBlur: true } as const;
// Kept outside App so the navigator gets the same options object on every App render.
const FROM_LEFT = { animation: 'ios_from_left' } as const;
const FROM_RIGHT = { animation: 'ios_from_right' } as const;
const FADE_FROM_BOTTOM = { animation: 'fade_from_bottom' } as const;
const FADE_EDGE_SWIPE = { ...FADE_FROM_BOTTOM, ...EDGE_SWIPE_SCREEN_OPTIONS } as const;
const SLIDE_UP = getSlideUpScreenOptions(Platform.OS);
/** Screens with nothing pinned to the bottom that the timer pills would cover. Routines places its own. */
const FLOATING_PILL_ROUTES = new Set<string>(['Cues', 'Cravings', 'Day', 'Tasks', 'Needs', 'Social']);
const PERSISTED_STORES = [
  useAdenosineStore,
  useAwayStore,
  useBehaviorStore,
  useLevelUpStore,
  useMeasurementsStore,
  useCheckInStore,
  useChecklistsStore,
  useCravingsStore,
  useCuesStore,
  useDashboardsStore,
  useDeadlockStore,
  useGuidedRoutinesStore,
  useHealthBarsStore,
  useHealthStore,
  useIdentitiesStore,
  usePartsStore,
  useInventoryStore,
  useJournalStore,
  useNeedsStore,
  usePeopleStore,
  useNameTrackingStore,
  useProjectsStore,
  useScreenUiStore,
  useScreenUseStore,
  useSettingsStore,
  useShopStore,
  useSidebarStore,
  useSunlightStore,
  useTidinessStore,
  useTimerStore,
  usePlaceVisitsStore,
  useUpNextStore,
  useWakeBonusStore,
];

const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['exp+recupero://', 'exp+recupero-preview://'],
  config: {
    screens: {
      Home: 'home',
      Timer: 'timer',
      Day: 'day',
      Tasks: 'tasks',
      BehaviorLog: 'behavior-log/:behaviorId',
      BehaviorForm: 'behavior-form',
      CategoryForm: 'category-form',
      Guided: 'guided',
      GuidedRoutine: 'guided/:routineId',
      GuidedRoutineForm: 'guided-form',
      Journal: 'journal',
      Dashboard: 'dashboard',
      Inventory: 'inventory',
      InventoryItem: 'inventory/:itemId',
      Shop: 'shop',
      MoneyLog: 'money-log',
      Cues: 'cues',
      Reminders: 'reminders',
      ScreenUse: 'screen-use',
      CueForm: 'cues/form',
      CueActivity: 'cues/activity',
      CueLogs: 'cues/logs',
      SavedPlaces: 'cues/places',
      LocationEdit: 'cues/places/edit',
      CheckIn: 'cues/check-in',
      Mood: 'mood',
      BodyLog: 'cues/body',
      Cravings: 'cravings',
      Identity: 'identity',
      IdentityVotes: 'identity/votes/:identityId',
      IdentityForm: 'identity/form',
      Parts: 'parts',
      PartCheckIn: 'parts/check-in',
      PartMeet: 'parts/meet/:draftId',
      PartForm: 'parts/edit/:partId',
      Part: 'parts/:partId',
      Needs: 'needs',
      Social: 'social',
      Person: 'social/person/:personId?',
      DetectedNames: 'social/detected',
      ChatsProjects: 'chats-projects',
      Names: 'chats-projects/names',
      NamesTime: 'chats-projects/today',
      ProjectTime: 'project-time',
      ProjectTimeDetail: 'project-time/project',
      RideItOut: 'cravings/ride/:behaviorId',
      Urge: 'cravings/urge/:behaviorId',
      Fridge: 'fridge',
      MealForm: 'fridge/meal',
    },
  },
};

// Sends screens opened and key actions to PostHog when the build has a key (REC-11). Started before the
// navigator mounts, so the first screen is counted too.
startAnalytics();

export default function App() {
  const fontsReady = useAppFonts();
  const [storesReady, setStoresReady] = useState(() => PERSISTED_STORES.every(store => store.persist.hasHydrated()));
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  const [activeRouteName, setActiveRouteName] = useState<string | undefined>();
  // The sidebar screen a pushed screen was opened from, so the web sidebar keeps it highlighted
  const [lastSidebarRoute, setLastSidebarRoute] = useState<SidebarRoute>(DEFAULT_ROUTE);
  const { pendingRouteName, deferNavigation, completeNavigation } = useDeferredSidebarNavigation<SidebarRoute>();
  const navLayout = useNavLayout();
  const [sidebarWidth, setSidebarWidth] = useSidebarWidth();
  const phoneSide = useSidebarStore(state => state.side);
  const showNames = useSidebarStore(state => state.showNames);
  const alwaysShow = useSidebarStore(state => state.alwaysShow);
  const sidebarOpen = useSidebarStore(state => state.open);
  const editingSidebar = useSidebarUiStore(state => state.editingSidebar);

  useEffect(() => {
    const checkStoresReady = () => setStoresReady(PERSISTED_STORES.every(store => store.persist.hasHydrated()));
    const unsubscribers = PERSISTED_STORES.map(store => store.persist.onFinishHydration(checkStoresReady));
    checkStoresReady();
    return () => unsubscribers.forEach(unsubscribe => unsubscribe());
  }, []);

  // Web: keeps a copy of the app's files so it opens without internet
  useEffect(() => {
    if (Platform.OS === 'web') registerOfflineCache();
  }, []);

  // Syncs with the cloud once the saved data is loaded, when signed in
  useEffect(() => {
    if (storesReady) startCloudSync();
  }, [storesReady]);

  // Keeps the wake-up XP bonus in step with sleep logs, so XP reads the right multiplier
  useEffect(() => {
    if (storesReady) startWakeIndexSync();
  }, [storesReady]);

  const screenUse = useScreenUseTracking();
  const previewShown = useScreenPreviewStore(state => state.shown);

  const restoredNav = useRestoredNavState(linking, storesReady);

  // Test branch only (REC-197): says in the phone's log that the code runs, and what it waits for
  const beat = useRef('');
  beat.current = JSON.stringify({
    fontsReady,
    nav: restoredNav.ready,
    waiting: storesReady ? [] : PERSISTED_STORES.filter(s => !s.persist.hasHydrated()).map(s => s.persist.getOptions().name),
  });
  useEffect(() => {
    if (process.env.EXPO_PUBLIC_REPRO !== '1') return;
    const say = () =>
      console.error(`REPROJS ${beat.current} ${navigationRef.getRootState()?.routes.map(r => r.name).join('>')}`);
    say();
    const timer = setInterval(say, 3000);
    return () => clearInterval(timer);
  }, [navigationRef]);

  const syncActiveRoute = useCallback(() => {
    if (process.env.EXPO_PUBLIC_REPRO === '1') {
      console.error(`REPROJS route ${navigationRef.getRootState()?.routes.map(r => r.name).join('>')}`);
    }
    const routeName = navigationRef.getCurrentRoute()?.name;
    setActiveRouteName(routeName);
    trackScreen(routeName);
    screenUse.routesChanged(navigationRef.getRootState()?.routes.map(route => route.name) ?? []);
    useScreenPreviewStore.getState().settle(navigationRef.getCurrentRoute());
    void saveLastScreen(navigationRef.getRootState()?.routes);
    if (Platform.OS === 'web') saveWebNavState(navigationRef.getRootState(), linking.config);
    if (isSidebarRoute(routeName)) setLastSidebarRoute(routeName);
    completeNavigation(routeName);
    // After a restart from an update button, show what changed.
    consumeOpenPatchNotesFlag().then(shouldOpen => {
      if (shouldOpen && useSettingsStore.getState().openPatchNotesAfterUpdate && navigationRef.isReady()) {
        navigationRef.navigate('PatchNotes');
      }
    });
  }, [completeNavigation, navigationRef, screenUse]);

  const timerRunning = useTimerStore(hasRunningTimer);
  useEffect(() => {
    // The navigator only rewrites the title when the route changes, so refresh it when a timer starts or stops
    if (Platform.OS !== 'web' || !navigationRef.isReady()) return;
    document.title = formatDocumentTitle(navigationRef.getCurrentRoute()?.name, timerRunning);
  }, [timerRunning, navigationRef]);

  const openSettings = useCallback(
    (tab: SettingsTab) => {
      if (navigationRef.isReady()) navigationRef.navigate('Settings', { tab });
    },
    [navigationRef],
  );

  const openTimer = useCallback(() => {
    useSidebarUiStore.getState().closePanel();
    if (navigationRef.isReady()) navigationRef.navigate('Timer');
  }, [navigationRef]);

  const openSidebarScreen = useCallback(
    (screen: SidebarScreen) => {
      useSidebarUiStore.getState().closePanel();
      if (screen.action === 'away') {
        useAwayStore.getState().reopen();
        return;
      }
      const routeName = screen.route;
      const alreadyShown = navigationRef.isReady() && navigationRef.getCurrentRoute()?.name === routeName;
      // Opened from the sidebar, so it counts for Screen use, and it's no longer a preview
      useScreenPreviewStore.getState().clear();
      screenUse.open({ screenId: screen.id, route: routeName }, alreadyShown);
      if (alreadyShown) return;
      setActiveRouteName(routeName);
      setLastSidebarRoute(routeName);
      deferNavigation(routeName, () => {
        if (navigationRef.isReady()) {
          // Put the screen on top of the stack (never pop back to an older copy), so Back returns to where you were.
          // An older copy of the same screen is taken out, so taps don't pile up screens that keep redrawing.
          navigationRef.dispatch(state =>
            CommonActions.reset({ ...state, ...routesWithTabOnTop(state.routes, routeName, isSidebarRoute) }),
          );
        }
      });
    },
    [deferNavigation, navigationRef, screenUse],
  );

  useAwayReportNavigation(navigationRef, activeRouteName != null);

  const backgroundHooks = (
    <AppBackgroundHooks
      storesReady={storesReady}
      navigationRef={navigationRef}
    />
  );
  // Both returns keep the hooks first in a fragment, so they stay mounted when the app finishes loading
  if (!fontsReady || !storesReady || !restoredNav.ready) return <>{backgroundHooks}</>;

  const onSidebarRoute = isSidebarRoute(activeRouteName);
  const onPhone = navLayout === 'phone';
  const sideNavShown = shouldShowSideNav(navLayout, onSidebarRoute, Platform.OS === 'web', {
    alwaysShow,
    open: sidebarOpen,
  });
  const navPx = sideNavWidth(navLayout, sideNavShown, sidebarWidth, showNames);
  // Customizing needs room for the names, so the icon-only rail widens for it
  const sideNavPx = editingSidebar && sideNavShown && !onPhone ? Math.max(navPx, SIDEBAR_DEFAULT_WIDTH) : navPx;
  const activeSidebarId = getActiveSidebarId(onSidebarRoute ? activeRouteName : lastSidebarRoute);
  const floatingPillsShown = !previewShown && activeRouteName != null && FLOATING_PILL_ROUTES.has(activeRouteName);

  return (
    <>
      {backgroundHooks}
      <GestureHandlerRootView
        style={{
          flex: 1,
        }}
      >
        <KeyboardProvider>
          <SafeAreaProvider initialMetrics={initialWindowMetrics}>
            <NavigationContainer
              ref={navigationRef}
              linking={linking}
              initialState={restoredNav.initialState}
              documentTitle={{ formatter: (_options, route) => formatDocumentTitle(route?.name, timerRunning) }}
              onReady={syncActiveRoute}
              onStateChange={syncActiveRoute}
            >
              <SideNavShownContext.Provider value={sideNavShown}>
                <View style={styles.appShell}>
                  <View style={[styles.body, onPhone && phoneSide === 'right' && styles.bodyRight]}>
                    {sideNavShown &&
                      (onPhone ? (
                        <PhoneRail
                          activeId={activeSidebarId}
                          onOpen={openSidebarScreen}
                          onOpenTimer={openTimer}
                          width={sideNavPx}
                        />
                      ) : (
                        <SideNav
                          activeId={activeSidebarId}
                          onOpen={openSidebarScreen}
                          width={sideNavPx}
                          onResize={navLayout === 'sidebar' && !editingSidebar ? setSidebarWidth : undefined}
                          onOpenSettings={openSettings}
                          onOpenTimer={openTimer}
                        />
                      ))}
                    <View style={styles.navigator}>
                      <Stack.Navigator
                        initialRouteName={DEFAULT_ROUTE}
                        screenOptions={STACK_SCREEN_OPTIONS}
                      >
                        <Stack.Screen
                          name="Home"
                          component={HomeScreen}
                          options={FROM_LEFT}
                        />
                        <Stack.Screen
                          name="Timer"
                          component={TimerScreen}
                          options={FADE_FROM_BOTTOM}
                        />
                        <Stack.Screen
                          name="Day"
                          component={DayScreen}
                          options={FADE_FROM_BOTTOM}
                        />
                        <Stack.Screen
                          name="Tasks"
                          component={TaskScreen}
                          options={FROM_RIGHT}
                        />

                        <Stack.Screen
                          name="BehaviorLog"
                          component={BehaviorScreen}
                        />
                        <Stack.Screen
                          name="BehaviorForm"
                          component={BehaviorFormScreen}
                        />
                        <Stack.Screen
                          name="CategoryForm"
                          component={CategoryFormScreen}
                        />
                        <Stack.Screen
                          name="Guided"
                          component={GuidedScreen}
                        />
                        <Stack.Screen
                          name="GuidedRoutine"
                          component={GuidedRunScreen}
                        />
                        <Stack.Screen
                          name="GuidedRoutineForm"
                          component={GuidedFormScreen}
                        />
                        <Stack.Screen
                          name="Journal"
                          component={JournalScreen}
                        />
                        <Stack.Screen
                          name="Dashboard"
                          component={DashboardScreen}
                          options={FADE_EDGE_SWIPE}
                        />
                        <Stack.Screen
                          name="Inventory"
                          component={InventoryScreen}
                          options={FADE_FROM_BOTTOM}
                        />
                        <Stack.Screen
                          name="InventoryItem"
                          component={InventoryItemScreen}
                        />
                        <Stack.Screen
                          name="Shop"
                          component={ShopScreen}
                        />
                        <Stack.Screen
                          name="MoneyLog"
                          component={MoneyLogScreen}
                        />
                        <Stack.Screen
                          name="Settings"
                          component={SettingsScreen}
                          options={EDGE_SWIPE_SCREEN_OPTIONS}
                        />
                        <Stack.Screen
                          name="PatchNotes"
                          component={PatchNotesScreen}
                        />
                        <Stack.Screen
                          name="AwayReport"
                          component={AwayReportScreen}
                          options={FADE_FROM_BOTTOM}
                        />
                        <Stack.Screen
                          name="NeedsHistory"
                          component={NeedsHistoryScreen}
                        />
                        <Stack.Screen
                          name="NeedsSettings"
                          component={NeedsSettingsScreen}
                        />
                        <Stack.Screen
                          name="Need"
                          component={NeedScreen}
                          options={SLIDE_UP}
                        />
                        <Stack.Screen
                          name="Urge"
                          component={UrgeScreen}
                          options={SLIDE_UP}
                        />
                        <Stack.Screen
                          name="Sunlight"
                          component={SunlightScreen}
                          options={SLIDE_UP}
                        />
                        <Stack.Screen
                          name="Adenosine"
                          component={AdenosineScreen}
                          options={SLIDE_UP}
                        />
                        <Stack.Screen
                          name="Health"
                          component={HealthScreen}
                          options={SLIDE_UP}
                        />
                        <Stack.Screen
                          name="HealthBarsSettings"
                          component={HealthBarsSettingsScreen}
                          options={SLIDE_UP}
                        />
                        <Stack.Screen
                          name="Measurements"
                          component={MeasurementsScreen}
                          options={SLIDE_UP}
                        />
                        <Stack.Screen
                          name="Measurement"
                          component={MeasurementScreen}
                          options={SLIDE_UP}
                        />
                        <Stack.Screen
                          name="Tidiness"
                          component={TidinessScreen}
                          options={SLIDE_UP}
                        />
                        <Stack.Screen
                          name="Cues"
                          component={CuesScreen}
                        />
                        <Stack.Screen
                          name="ScreenUse"
                          component={ScreenUseScreen}
                          options={FADE_FROM_BOTTOM}
                        />
                        <Stack.Screen
                          name="Reminders"
                          component={RemindersScreen}
                        />
                        <Stack.Screen
                          name="CueForm"
                          component={CueFormScreen}
                          options={EDGE_SWIPE_SCREEN_OPTIONS}
                        />
                        <Stack.Screen
                          name="CueActivity"
                          component={CueActivityScreen}
                        />
                        <Stack.Screen
                          name="CueLogs"
                          component={CueLogsScreen}
                        />
                        <Stack.Screen
                          name="SavedPlaces"
                          component={PlacesScreen}
                          options={EDGE_SWIPE_SCREEN_OPTIONS}
                        />
                        <Stack.Screen
                          name="LocationEdit"
                          component={LocationEditScreen}
                          options={EDGE_SWIPE_SCREEN_OPTIONS}
                        />
                        <Stack.Screen
                          name="CheckIn"
                          component={CheckInScreen}
                        />
                        <Stack.Screen
                          name="Mood"
                          component={MoodScreen}
                        />
                        <Stack.Screen
                          name="BodyLog"
                          component={BodyLogScreen}
                        />
                        <Stack.Screen
                          name="Cravings"
                          component={CravingsScreen}
                          options={FADE_FROM_BOTTOM}
                        />
                        <Stack.Screen
                          name="Needs"
                          component={NeedsScreen}
                          options={FADE_FROM_BOTTOM}
                        />
                        <Stack.Screen
                          name="Social"
                          component={SocialScreen}
                          options={FADE_FROM_BOTTOM}
                        />
                        <Stack.Screen
                          name="Person"
                          component={PersonScreen}
                          options={EDGE_SWIPE_SCREEN_OPTIONS}
                        />
                        <Stack.Screen
                          name="SharedPhoto"
                          component={SharedPhotoScreen}
                          // Each shared picture gets its own page, also when one is already open
                          getId={({ params }) => params.uri}
                        />
                        <Stack.Screen
                          name="ChatsProjects"
                          component={ChatsProjectsScreen}
                        />
                        <Stack.Screen
                          name="Names"
                          component={NamesScreen}
                        />
                        <Stack.Screen
                          name="DetectedNames"
                          component={DetectedNamesScreen}
                        />
                        <Stack.Screen
                          name="NamesTime"
                          component={NamesTimeScreen}
                        />
                        <Stack.Screen
                          name="RideItOut"
                          component={RideItOutScreen}
                        />
                        <Stack.Screen
                          name="ChecklistForm"
                          component={ChecklistFormScreen}
                        />
                        <Stack.Screen
                          name="ChecklistRun"
                          component={ChecklistRunScreen}
                        />
                        <Stack.Screen
                          name="MealBatchForm"
                          component={MealBatchFormScreen}
                        />
                        <Stack.Screen
                          name="Fridge"
                          component={FridgeScreen}
                        />
                        <Stack.Screen
                          name="MealForm"
                          component={MealFormScreen}
                        />
                        <Stack.Screen
                          name="Identity"
                          component={IdentityScreen}
                          options={FADE_FROM_BOTTOM}
                        />
                        <Stack.Screen
                          name="IdentityVotes"
                          component={IdentityVotesScreen}
                        />
                        <Stack.Screen
                          name="IdentityForm"
                          component={IdentityFormScreen}
                        />
                        <Stack.Screen
                          name="Parts"
                          component={PartsScreen}
                          options={FADE_FROM_BOTTOM}
                        />
                        <Stack.Screen
                          name="Part"
                          component={PartScreen}
                        />
                        <Stack.Screen
                          name="PartMeet"
                          component={PartMeetScreen}
                        />
                        <Stack.Screen
                          name="PartCheckIn"
                          component={PartCheckInScreen}
                        />
                        <Stack.Screen
                          name="PartForm"
                          component={PartFormScreen}
                        />
                        <Stack.Screen
                          name="ProjectTime"
                          component={ProjectTimeScreen}
                        />
                        <Stack.Screen
                          name="ProjectTimeDetail"
                          component={ProjectTimeDetailScreen}
                        />
                        <Stack.Screen
                          name="Projects"
                          component={ProjectsScreen}
                        />
                        <Stack.Screen
                          name="ProjectTree"
                          component={ProjectTreeScreen}
                          options={EDGE_SWIPE_SCREEN_OPTIONS}
                        />
                        <Stack.Screen
                          name="ProjectForm"
                          component={ProjectFormScreen}
                        />
                        <Stack.Screen
                          name="ProjectNodeForm"
                          component={ProjectNodeFormScreen}
                        />
                      </Stack.Navigator>
                      {previewShown && (
                        <ScreenPreviewPill onBack={() => navigationRef.canGoBack() && navigationRef.goBack()} />
                      )}
                      {pendingRouteName != null && (
                        <View style={styles.screenLoading}>
                          <ActivityIndicator
                            color={Colors.text.faint}
                            size="small"
                          />
                          <Text style={styles.screenLoadingText}>Loading</Text>
                        </View>
                      )}
                    </View>
                  </View>
                  <ImageClearHost />
                  <ReminderToastHost
                    navigationRef={navigationRef}
                    sideNavWidth={sideNavPx}
                  />
                  {floatingPillsShown && (
                    <NavFloatingPills
                      sideNavWidth={sideNavPx}
                      onTimerPress={() => navigationRef.isReady() && navigationRef.navigate('Timer')}
                      onRestPress={behaviorId =>
                        navigationRef.isReady() &&
                        navigationRef.navigate('BehaviorLog', { behaviorId, initialMode: 'log' })
                      }
                    />
                  )}
                  <SidebarPanel
                    activeId={activeSidebarId}
                    onOpen={openSidebarScreen}
                    onOpenTimer={openTimer}
                  />
                </View>
              </SideNavShownContext.Provider>
            </NavigationContainer>
            <ConfettiOverlay />
            <ProjectUnlockHost
              sideNavWidth={sideNavPx}
              onOpen={projectId => navigationRef.isReady() && navigationRef.navigate('ProjectTree', { projectId })}
            />
            <NeedFillOverlayHost
              active={activeRouteName === 'Home'}
              sideNavWidth={sideNavPx}
            />
            <EffectPromptHost />
            <LevelUpHost
              onOpenBehavior={behaviorId =>
                navigationRef.isReady() && navigationRef.navigate('BehaviorLog', { behaviorId })
              }
            />
            <WakeBonusSheet onOpenSettings={() => openSettings('xp')} />
            <DateTimePickerHost />
          </SafeAreaProvider>
        </KeyboardProvider>
      </GestureHandlerRootView>
    </>
  );
}

const styles = StyleSheet.create({
  appShell: {
    flex: 1,
  },
  bodyRight: { flexDirection: 'row-reverse' },
  // Holds the rail or sidebar beside the screens
  body: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: Colors.bg.primary,
  },
  navigator: {
    flex: 1,
  },
  screenLoading: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: Colors.bg.primary,
  },
  screenLoadingText: {
    color: Colors.text.faint,
    fontSize: 13,
    fontWeight: '600',
  },
});
