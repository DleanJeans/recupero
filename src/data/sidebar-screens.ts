import type { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import type { RootStackParamList } from '../types/navigation';
import type { SidebarSection } from '../types/sidebar';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

/** Routes that open without params, so the sidebar can open them directly. */
type PlainRoute = {
  [K in keyof RootStackParamList]: undefined extends RootStackParamList[K] ? K : never;
}[keyof RootStackParamList];

interface SidebarScreenBase {
  /** Saved in the user's layout, so never rename it. */
  id: string;
  /** An older id this screen takes over: a layout that shows it keeps the same spot. */
  replaces?: string;
  label: string;
  /** Under the icon on the phone rail: about 9 characters at most. Defaults to `label`. */
  railLabel?: string;
  /** Ionicons name that also has an `-outline` version. */
  icon: IoniconName;
  /** Section it starts in: the id of one of DEFAULT_SIDEBAR_SECTIONS. */
  section: 'habit' | 'today' | 'you' | 'app';
  /** Starts under Hidden instead of on the sidebar. */
  startsHidden?: true;
  /** The phone rail shows its live badge, dot or time (see use-sidebar-value.ts). */
  liveOnRail?: true;
}

export type SidebarScreen = SidebarScreenBase &
  (
    | { route: PlainRoute; action?: undefined }
    /** Opens something that is not a screen of its own. */
    | { route?: undefined; action: 'away' }
  );

export type SidebarRoute = PlainRoute;

/** The screen the app opens on, and where Back ends up when a screen was opened on its own. */
export const DEFAULT_ROUTE = 'Dashboard' satisfies SidebarRoute;

/** The sections of a new sidebar, before the user changes them. */
export const DEFAULT_SIDEBAR_SECTIONS: ReadonlyArray<Omit<SidebarSection, 'items'>> = [
  { id: 'habit', name: 'Habit loop' },
  { id: 'today', name: 'Today' },
  { id: 'you', name: 'You and home' },
  { id: 'app', name: 'App' },
];

/**
 * Every screen the sidebar can show, in its starting order. To give a new screen a place, add it here: people who
 * already arranged their sidebar get it in its starting section by itself.
 */
export const SIDEBAR_SCREENS: readonly SidebarScreen[] = [
  // Cue → Craving → Routine, the habit loop
  { id: 'cues', label: 'Cues', icon: 'eye', route: 'Cues', section: 'habit' },
  {
    id: 'reminders-screen',
    // Was a tab of Cues, hidden to start with: the new id puts it on sidebars that never showed it
    replaces: 'reminders',
    label: 'Reminders',
    railLabel: 'Remind',
    icon: 'notifications',
    route: 'Reminders',
    section: 'habit',
  },
  { id: 'cravings', label: 'Cravings', icon: 'flame', route: 'Cravings', section: 'habit' },
  { id: 'routines', label: 'Routines', icon: 'repeat', route: 'Home', section: 'habit' },
  { id: 'identity', label: 'Identity', icon: 'finger-print', route: 'Identity', section: 'habit' },
  { id: 'guided', label: 'Guided', icon: 'play-circle', route: 'Guided', section: 'habit' },
  { id: 'checkin', label: 'Check-in', icon: 'ribbon', route: 'CheckIn', section: 'habit', startsHidden: true },
  {
    id: 'places-map',
    // Started hidden as a plain list: the new id puts the map on sidebars that never showed it
    replaces: 'places',
    label: 'Places',
    icon: 'location',
    route: 'SavedPlaces',
    section: 'habit',
  },
  {
    id: 'activity',
    label: 'Cue activity',
    railLabel: 'Activity',
    icon: 'pulse',
    route: 'CueActivity',
    section: 'habit',
    startsHidden: true,
  },

  {
    id: 'dashboard',
    label: 'Dashboard',
    // The full word is cut off on the rail
    railLabel: 'Dash',
    icon: 'grid',
    route: 'Dashboard',
    section: 'today',
  },
  { id: 'tasks', label: 'Tasks', icon: 'checkmark-circle', route: 'Tasks', section: 'today', liveOnRail: true },
  { id: 'journal', label: 'Journal', icon: 'book', route: 'Journal', section: 'today', liveOnRail: true },
  { id: 'timer', label: 'Timer', icon: 'timer', route: 'Timer', section: 'today', liveOnRail: true },
  { id: 'stats', label: 'Stats', icon: 'calendar', route: 'Day', section: 'today' },
  { id: 'projects', label: 'Projects', icon: 'git-branch', route: 'Projects', section: 'today' },
  {
    id: 'project-time',
    label: 'Project time',
    railLabel: 'Proj time',
    icon: 'pie-chart',
    route: 'ProjectTime',
    section: 'today',
  },
  { id: 'shop', label: 'Shop', icon: 'bag-handle', route: 'Shop', section: 'today', startsHidden: true },

  { id: 'mood', label: 'Mood', icon: 'happy', route: 'Mood', section: 'you' },
  { id: 'parts', label: 'Parts', icon: 'people-circle', route: 'Parts', section: 'you' },
  { id: 'needs', label: 'Needs', icon: 'battery-half', route: 'Needs', section: 'you' },
  { id: 'social', label: 'Social', icon: 'people', route: 'Social', section: 'you' },
  { id: 'body', label: 'Body', icon: 'body', route: 'Measurements', section: 'you' },
  { id: 'health', label: 'Health', icon: 'heart', route: 'Health', section: 'you' },
  { id: 'sunlight', label: 'Sunlight', icon: 'sunny', route: 'Sunlight', section: 'you' },
  { id: 'tidiness', label: 'Tidiness', icon: 'sparkles', route: 'Tidiness', section: 'you' },
  { id: 'inventory', label: 'Inventory', icon: 'cube', route: 'Inventory', section: 'you', liveOnRail: true },
  { id: 'fridge', label: 'Fridge', icon: 'snow', route: 'Fridge', section: 'you', startsHidden: true },
  { id: 'adenosine', label: 'Adenosine', icon: 'moon', route: 'Adenosine', section: 'you', startsHidden: true },
  {
    id: 'needs-history',
    label: 'Needs history',
    railLabel: 'History',
    icon: 'time',
    route: 'NeedsHistory',
    section: 'you',
    startsHidden: true,
  },

  { id: 'screen-use', label: 'Screen use', railLabel: 'Use', icon: 'stats-chart', route: 'ScreenUse', section: 'app' },
  { id: 'settings', label: 'Settings', icon: 'settings', route: 'Settings', section: 'app' },
  {
    id: 'patch-notes',
    label: 'Patch notes',
    railLabel: 'Notes',
    icon: 'document-text',
    route: 'PatchNotes',
    section: 'app',
    startsHidden: true,
  },
  {
    id: 'away',
    label: 'While away',
    railLabel: 'Away',
    icon: 'trending-down',
    action: 'away',
    section: 'app',
    startsHidden: true,
  },
];

const SCREEN_BY_ID = new Map(SIDEBAR_SCREENS.map(screen => [screen.id, screen]));
const SIDEBAR_ROUTES = new Set<string>(SIDEBAR_SCREENS.flatMap(screen => screen.route ?? []));

export function getSidebarScreen(id: string): SidebarScreen | undefined {
  return SCREEN_BY_ID.get(id);
}

/** Whether a route is one of the sidebar's screens (the phone rail shows on those; logs and forms get the full width). */
export function isSidebarRoute(routeName: string | undefined): routeName is SidebarRoute {
  return routeName != null && SIDEBAR_ROUTES.has(routeName);
}

/** The sidebar entry to highlight for the screen that is open. */
export function getActiveSidebarId(routeName: string): string | undefined {
  return SIDEBAR_SCREENS.find(screen => screen.route === routeName)?.id;
}
