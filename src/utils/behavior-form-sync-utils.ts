import type { BehaviorEntry } from '../types/behavior';

/**
 * Identity of the parts of a behaviour that the edit form shows. Logs, the last-logged time and the auto-track sync
 * cursors change in the background (auto-tracking, timers, cloud sync), and must not reset what the user is editing.
 */
export function getBehaviorFormKey(behavior: BehaviorEntry | undefined): string {
  if (!behavior) return '';
  const {
    logs: _logs,
    lastTimestamp: _lastTimestamp,
    autoTrackApp,
    autoTrackMacApp,
    autoTrackSite,
    ...rest
  } = behavior;
  return JSON.stringify({
    ...rest,
    autoTrackApp: autoTrackApp && { ...autoTrackApp, syncedUntil: undefined },
    autoTrackMacApp: autoTrackMacApp && {
      ...autoTrackMacApp,
      syncedUntil: undefined,
      firstSyncedUntil: undefined,
      macMarks: undefined,
    },
    autoTrackSite: autoTrackSite && {
      ...autoTrackSite,
      syncedUntil: undefined,
      computerSyncedUntil: undefined,
      computerMarks: undefined,
    },
  });
}
