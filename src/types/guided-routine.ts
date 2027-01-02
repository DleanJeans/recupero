/** A routine that starts with one button and keeps you on it, e.g. Quick nap. */

export type GuidedPlatform = 'android' | 'ios' | 'web';

/** What happens when a guarded app or site comes to the front during a run. */
export type BringBackStyle = 'straight' | 'countdown' | 'ask';

export interface GuidedApp {
  packageName: string;
  label: string;
}

export interface GuidedOpenStep extends GuidedApp {
  /** Start playback once the app has opened. */
  pressPlay: boolean;
}

export interface GuidedWakeStep {
  minutes: number;
  /** Count only while the screen is off; turning it on starts the count again. */
  screenOffOnly: boolean;
  /** Ring this long after Start even if the screen never stayed off. */
  capMinutes?: number;
  pauseMedia: boolean;
  /** Offers the dim clock on the floating timer (screen-off counts only). Missing means yes. */
  dimClock?: boolean;
  /** Has a switch on the Start screen. */
  optional: boolean;
  /** The Start screen's switch; only read when optional. */
  on: boolean;
}

export interface GuidedLogStep {
  name: string;
  /** Set once the behavior exists; `name` finds it again if it was deleted. */
  behaviorId?: string;
  optional: boolean;
  on: boolean;
}

export interface GuidedGuard {
  mode: 'list' | 'all';
  apps: GuidedApp[];
  /** Website hosts, e.g. reddit.com. */
  sites: string[];
  style: BringBackStyle;
  /** Shown on the bring-back card. */
  note: string;
}

export interface GuidedRoutine {
  id: string;
  name: string;
  emoji: string;
  /** Set when the routine uses apps or sites: it then starts only there. */
  platform?: GuidedPlatform;
  open?: GuidedOpenStep;
  wake?: GuidedWakeStep;
  log?: GuidedLogStep;
  guard?: GuidedGuard;
  createdAt: number;
  lastRunAt?: number;
}

export type GuidedRoutineInput = Omit<GuidedRoutine, 'id' | 'createdAt' | 'lastRunAt'>;

/** How a run ended, as the native side reports it. */
export interface GuidedRunResult {
  routineId: string;
  startedAt: number;
  endedAt: number;
  /** When the longest screen-off stretch began; 0 when the screen never went off. */
  offStartAt: number;
  longestOffMs: number;
  broughtBack: number;
  /** 'done': the alarm was answered or the run finished by itself. 'ended': End was tapped. */
  outcome: 'done' | 'ended';
}

/** A run still going, read from the native side. */
export interface GuidedRunState {
  routineId: string;
  startedAt: number;
  /** When the screen went off, while it is off. */
  offStartAt: number;
  /** Length of the countdown, extensions included. 0 means no alarm. */
  targetMs: number;
  broughtBack: number;
}
