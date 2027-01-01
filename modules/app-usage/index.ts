import { requireOptionalNativeModule } from 'expo';
import type { AppUsageEvent, MediaEvent, SiteMark } from '../../src/types/app-usage';
import type { NameMark, SentMark } from '../../src/types/name-tracking';
import type { SeenNumber } from '../../src/types/seen-name';
import type { SubMark } from '../../src/utils/sub-behavior-utils';

export interface LaunchableApp {
  packageName: string;
  label: string;
}

interface AppUsageNativeModule {
  hasPermission(): boolean;
  openPermissionSettings(): void;
  queryEvents(start: number, end: number): Promise<AppUsageEvent[]>;
  /** file:// uri of the app's icon. Missing in builds made before app icons. */
  getAppIcon?(packageName: string): Promise<string | null>;
  /** Missing in builds made before the timer overlay. */
  canDrawOverlays?(): boolean;
  openOverlaySettings?(): void;
  startTimerOverlay?(timersJson: string, visible: boolean): void;
  setTimerOverlayVisible?(visible: boolean): void;
  stopTimerOverlay?(): void;
  /** Whether the user dismissed or hid the floating timer. Missing in builds made before REC-78's switch. */
  isTimerOverlayHidden?(): boolean;
  /** Shows the floating timer again, or hides it in every app. */
  setTimerOverlayShown?(shown: boolean): void;
  getLaunchableApps(): Promise<LaunchableApp[]>;
  /** Opens an app by package name; false if it can't be opened. Missing in builds made before the Shopping timer app setting. */
  launchApp?(packageName: string): boolean;
  /**
   * Guided routine runs (GuidedRoutineService): brings you back from guarded apps, counts the nap down while the
   * screen is off and rings. Missing in builds made before guided routines.
   */
  startRoutine?(json: string): boolean;
  /** Ends the run as if End was tapped. */
  stopRoutine?(): void;
  extendRoutine?(minutes: number): void;
  /** The run going on as JSON (GuidedRunState), or ''. */
  getRoutineRun?(): string;
  /** The last finished run as JSON (GuidedRunResult), or ''; handed over once. */
  takeRoutineResult?(): string;
  isSiteTrackingEnabled(): boolean;
  openAccessibilitySettings(): void;
  getSiteMarks(start: number, end: number): Promise<SiteMark[]>;
  /** JSON of the last address bar read by the watcher. Missing in builds made before the site debug view. */
  getSiteDebug?(): string;
  /** Notification access (to see media play/pause). Missing in builds made before media tracking. */
  isMediaWatchEnabled?(): boolean;
  openNotificationListenerSettings?(): void;
  getMediaEvents?(start: number, end: number): Promise<MediaEvent[]>;
  /** Who messaged you in WhatsApp or Messenger (notification titles). Missing in builds made before People auto-log. */
  getChatEvents?(start: number, end: number): Promise<{ timestamp: number; packageName: string; title: string }[]>;
  /** JSON of NameTrackingConfig: the apps to read chat and project names in (REC-102). Missing in older builds. */
  setNameTracking?(json: string): void;
  /** Names seen at the top of those apps, kept for about a week. */
  getNameMarks?(start: number, end: number): Promise<NameMark[]>;
  /** Messages sent in those chats, kept for about a week. Missing in builds that can't notice them. */
  getSentMarks?(start: number, end: number): Promise<SentMark[]>;
  /** The last steps of noticing sent messages, without names or text, for finding out why one was missed. */
  getSendTrace?(): string;
  /** JSON array of { packageName, name } to take out of what was seen. */
  forgetNames?(json: string): void;
  /** Notes the chat notifications showing right now. Missing in older builds. */
  readShowingNotifications?(): void;
  /** Numbers read from WhatsApp contact info pages. Missing in builds made before profile autofill. */
  getWhatsAppNumbers?(): Promise<SeenNumber[]>;
  /** JSON array of AppOpenWatch. Missing in builds made before app-open reminders. */
  setAppOpenWatches?(json: string): void;
  /** JSON array of NeedAppOverlayWatch: apps that show the timer overlay when opened. Missing in older builds. */
  setNeedAppOverlayWatches?(json: string): void;
  /** Sub-behavior picks made on the overlay (app, sub, from when). Missing in builds made before sub-behaviors. */
  getSubMarks?(start: number, end: number): Promise<SubMark[]>;
  /** From now on the app's time goes to this sub (also updates a showing overlay). */
  setActiveSub?(packageName: string, subId: string): void;
  /** The sub last picked for the app, or null. */
  getActiveSub?(packageName: string): string | null;
}

/** Android-only. `null` on iOS, web, and builds made before this module existed. */
export const AppUsage = requireOptionalNativeModule<AppUsageNativeModule>('AppUsage');
