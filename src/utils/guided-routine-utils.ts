import type {
  GuidedPlatform,
  GuidedRoutine,
  GuidedRoutineInput,
  GuidedRunResult,
  GuidedRunState,
} from '../types/guided-routine';

export const DEFAULT_WAKE_MINUTES = 25;
export const MIN_WAKE_MINUTES = 1;
export const MAX_WAKE_MINUTES = 600;
export const WAKE_CAP_MINUTES = 60;

export const PLATFORM_LABEL: Record<GuidedPlatform, string> = { android: 'Android', ios: 'iPhone', web: 'Web' };

/** The sites and apps offered as one-tap chips in the editor. */
export const SUGGESTED_GUARD_APPS = [
  { packageName: 'com.instagram.android', label: 'Instagram' },
  { packageName: 'com.google.android.youtube', label: 'YouTube' },
  { packageName: 'com.reddit.frontpage', label: 'Reddit' },
  { packageName: 'com.zhiliaoapp.musically', label: 'TikTok' },
];

export function quickNapTemplate(): GuidedRoutineInput {
  return {
    name: 'Quick nap',
    emoji: '😴',
    wake: {
      minutes: DEFAULT_WAKE_MINUTES,
      screenOffOnly: true,
      pauseMedia: true,
      optional: false,
      on: true,
    },
    log: { name: 'Nap', optional: false, on: true },
    guard: {
      mode: 'list',
      apps: SUGGESTED_GUARD_APPS.slice(0, 3),
      sites: ['reddit.com'],
      style: 'countdown',
      note: "You're tired, not bored. Ten minutes of lying down beats an hour of this.",
    },
  };
}

export function blankRoutine(): GuidedRoutineInput {
  return { name: '', emoji: '▶️' };
}

/** True when the routine watches for apps or sites. */
export function hasGuard(routine: Pick<GuidedRoutine, 'guard'>): boolean {
  const guard = routine.guard;
  return !!guard && (guard.mode === 'all' || guard.apps.length > 0 || guard.sites.length > 0);
}

/** A routine that uses apps belongs to the platform it was set up on. */
export function routinePlatform(
  routine: Pick<GuidedRoutine, 'guard' | 'open' | 'platform'>,
  current: GuidedPlatform,
): GuidedPlatform | undefined {
  if (!routine.open && !hasGuard(routine)) return undefined;
  return routine.platform ?? current;
}

export function wakeOn(routine: Pick<GuidedRoutine, 'wake'>): boolean {
  return !!routine.wake && (!routine.wake.optional || routine.wake.on);
}

export function logOn(routine: Pick<GuidedRoutine, 'log'>): boolean {
  return !!routine.log && (!routine.log.optional || routine.log.on);
}

/** "reddit.com" from "https://www.Reddit.com/r/all"; '' when it isn't a site. */
export function siteHost(text: string): string {
  const host = text
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, '')
    .split(/[/?#:]/)[0]
    .replace(/^www\./, '');
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) ? host : '';
}

/** One line under the routine's name in the list, e.g. "Audible, 25 min". */
export function routineSummary(routine: GuidedRoutine): string {
  const parts: string[] = [];
  if (routine.open) parts.push(routine.open.label);
  if (routine.wake) parts.push(wakeOn(routine) ? `${routine.wake.minutes} min` : 'no alarm');
  if (parts.length === 0 && routine.log) parts.push(`Logs ${routine.log.name}`);
  return parts.join(', ');
}

/** The text handed to the native run (GuidedRoutineConfig in Kotlin). */
export function nativeRunConfig(routine: GuidedRoutine): string {
  const wake = wakeOn(routine) ? routine.wake : undefined;
  const guard = hasGuard(routine) ? routine.guard : undefined;
  return JSON.stringify({
    routineId: routine.id,
    name: routine.name,
    emoji: routine.emoji,
    appPackage: routine.open?.packageName ?? '',
    appLabel: routine.open?.label ?? '',
    pressPlay: routine.open?.pressPlay ?? false,
    wakeMinutes: wake?.minutes ?? 0,
    screenOffOnly: wake?.screenOffOnly ?? false,
    capMinutes: wake?.screenOffOnly ? (wake.capMinutes ?? 0) : 0,
    pauseMedia: wake?.pauseMedia ?? false,
    // Kept when tonight's alarm is switched off: the dim screen then shows the time
    dim: !!routine.wake?.screenOffOnly && routine.wake.dimClock !== false,
    guardAll: guard?.mode === 'all',
    guardApps: guard?.mode === 'list' ? guard.apps : [],
    guardSites: guard?.mode === 'list' ? guard.sites : [],
    style: guard?.style ?? 'countdown',
    note: guard?.note.trim() ?? '',
  });
}

function parseObject(json: string | undefined | null): Record<string, unknown> | null {
  if (!json) return null;
  try {
    const value = JSON.parse(json);
    return value && typeof value === 'object' && typeof value.routineId === 'string' ? value : null;
  } catch {
    return null;
  }
}

const num = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : 0);

export function parseRunState(json: string | undefined | null): GuidedRunState | null {
  const value = parseObject(json);
  if (!value) return null;
  return {
    routineId: value.routineId as string,
    startedAt: num(value.startedAt),
    offStartAt: num(value.offStartAt),
    targetMs: num(value.targetMs),
    broughtBack: num(value.broughtBack),
  };
}

export function parseRunResult(json: string | undefined | null): GuidedRunResult | null {
  const value = parseObject(json);
  if (!value) return null;
  return {
    routineId: value.routineId as string,
    startedAt: num(value.startedAt),
    endedAt: num(value.endedAt),
    offStartAt: num(value.offStartAt),
    longestOffMs: num(value.longestOffMs),
    broughtBack: num(value.broughtBack),
    outcome: value.outcome === 'done' ? 'done' : 'ended',
  };
}

const MIN_LOG_MS = 60_000;

/**
 * The time to log for a finished run, or null when there is nothing to log. With a screen-off countdown it is the
 * longest stretch the screen stayed off; otherwise the whole run.
 */
export function runLogSpan(
  routine: Pick<GuidedRoutine, 'wake'>,
  result: GuidedRunResult,
): { start: number; end: number } | null {
  const screenBased = routine.wake?.screenOffOnly ?? false;
  const start = screenBased ? result.offStartAt : result.startedAt;
  const length = screenBased ? result.longestOffMs : result.endedAt - result.startedAt;
  if (!start || length < MIN_LOG_MS) return null;
  return { start, end: start + length };
}

/** What the run's ring shows: time left while the screen is off, else the full count it will start from. */
export function remainingMs(state: GuidedRunState, now: number): number {
  if (!state.targetMs) return 0;
  if (!state.offStartAt) return state.targetMs;
  return Math.max(0, state.targetMs - (now - state.offStartAt));
}

/** "25:00", "1:05:00". */
export function formatCountdown(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
}

export function lastRunLabel(lastRunAt: number | undefined, now: number): string {
  if (!lastRunAt) return '';
  const last = new Date(lastRunAt);
  const time = last.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const startOfDay = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);
  const days = Math.round((startOfDay(now) - startOfDay(lastRunAt)) / 86_400_000);
  if (days === 0) return `Last one: today, ${time}`;
  if (days === 1) return `Last one: yesterday, ${time}`;
  return `Last one: ${last.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
}

export function runSummaryText(result: GuidedRunResult, logged: boolean, wantsLog: boolean): string {
  if (logged) return result.outcome === 'done' ? 'Logged for you.' : 'Logged what you did. It still counts.';
  if (!wantsLog) return 'Not logged, as you chose.';
  return 'Too short to log.';
}

export function clampWakeMinutes(minutes: number): number {
  if (!Number.isFinite(minutes) || minutes <= 0) return MIN_WAKE_MINUTES;
  return Math.min(MAX_WAKE_MINUTES, Math.max(MIN_WAKE_MINUTES, Math.round(minutes)));
}
