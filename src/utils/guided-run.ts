import { Platform } from 'react-native';
import { AppUsage } from '../../modules/app-usage';
import { useBehaviorStore } from '../store/behavior-store';
import { useGuidedRoutinesStore } from '../store/guided-routines-store';
import type { GuidedPlatform, GuidedRoutine, GuidedRunResult } from '../types/guided-routine';
import { trackEvent } from './analytics';
import { hasGuard, logOn, nativeRunConfig, parseRunResult, runLogSpan } from './guided-routine-utils';

export const CURRENT_PLATFORM = Platform.OS as GuidedPlatform;

/** False on the web, the iPhone and Android builds from before guided routines. */
export const canRunRoutines = typeof AppUsage?.startRoutine === 'function';

export type RunPermission = 'overlay' | 'accessibility';

/** What still has to be allowed before the routine can do its job. */
export function missingRunPermissions(routine: GuidedRoutine): RunPermission[] {
  if (!AppUsage) return [];
  const missing: RunPermission[] = [];
  if (!AppUsage.canDrawOverlays?.()) missing.push('overlay');
  if (hasGuard(routine) && !AppUsage.isSiteTrackingEnabled()) missing.push('accessibility');
  return missing;
}

export function openRunPermission(permission: RunPermission): void {
  if (permission === 'overlay') AppUsage?.openOverlaySettings?.();
  else AppUsage?.openAccessibilitySettings();
}

export function startGuidedRun(routine: GuidedRoutine): boolean {
  useGuidedRoutinesStore.getState().clearLastResult();
  const started = AppUsage?.startRoutine?.(nativeRunConfig(routine)) ?? false;
  if (started) trackEvent('guided_run_started');
  return started;
}

/** The behavior the routine logs: the saved one, else one with its name, else a new one. */
function ensureLogBehavior(routine: GuidedRoutine): string | undefined {
  const log = routine.log;
  if (!log) return undefined;
  const { behaviors, addBehavior } = useBehaviorStore.getState();
  const name = log.name.trim();
  const existing =
    behaviors.find(behavior => behavior.id === log.behaviorId) ??
    behaviors.find(behavior => behavior.name.trim().toLowerCase() === name.toLowerCase());
  if (existing) return existing.id;
  if (!name) return undefined;
  return addBehavior(
    name,
    'desirable',
    routine.emoji,
    0,
    'rest',
    undefined,
    undefined,
    false,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    true,
    undefined,
    undefined,
    true,
  );
}

/** Logs a finished run and keeps its summary. */
export function applyRunResult(result: GuidedRunResult): void {
  const store = useGuidedRoutinesStore.getState();
  const routine = store.routines.find(r => r.id === result.routineId);
  if (!routine) return;
  const span = logOn(routine) ? runLogSpan(routine, result) : null;
  const behaviorId = span ? ensureLogBehavior(routine) : undefined;
  if (span && behaviorId) useBehaviorStore.getState().logBehavior(behaviorId, span.start, {}, span.end);
  store.finishRun(result, !!behaviorId, behaviorId);
}

/** Picks up a run that finished on the native side. Returns its routine's id. */
export function collectRunResult(): string | undefined {
  const result = parseRunResult(AppUsage?.takeRoutineResult?.());
  if (!result) return undefined;
  applyRunResult(result);
  return result.routineId;
}
