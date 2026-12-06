import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useAwayStore } from '../store/away-store';
import { useBehaviorStore } from '../store/behavior-store';
import { useNeedsStore } from '../store/needs-store';
import { useSettingsStore } from '../store/settings-store';
import { useTidinessStore } from '../store/tidiness-store';
import { useTimerStore } from '../store/timer-store';
import {
  type AwaySnapshot,
  buildAwayPreviewReport,
  buildAwayReport,
  isAwayReportEmpty,
} from '../utils/away-report-utils';
import { computeNeedSnapshots } from '../utils/need-level-utils';
import { getEffectiveXp } from '../utils/xp-utils';

/** Effective XP of every behavior that can decay, and every need level, right now. */
function readCurrent(now: number) {
  const { behaviors, categories } = useBehaviorStore.getState();
  const { dayCutoffHour, hidePrivate } = useSettingsStore.getState();
  const xp: Record<string, number> = {};
  for (const behavior of behaviors) {
    if (!behavior.xpEnabled || !behavior.xpDecay || behavior.archivedAt != null) continue;
    if (hidePrivate && behavior.private) continue;
    xp[behavior.id] = getEffectiveXp(behavior, now, dayCutoffHour);
  }
  const needsState = useNeedsStore.getState();
  const timer = useTimerStore.getState();
  const tidiness = useTidinessStore.getState();
  const needs = computeNeedSnapshots(
    {
      behaviors,
      categories,
      configs: needsState.needs,
      checkIns: needsState.checkIns,
      timerBehaviorId: timer.lockedBehaviorId,
      timerStart: timer.startTimestamp,
      timerStop: timer.stopTimestamp,
      parkedTimers: timer.parked,
      tidySpots: tidiness.spots,
      tidyMarks: tidiness.marks,
    },
    now,
  ).map(need => ({ id: need.id, level: need.level, cravingLine: need.config.cravingLine }));
  return { xp, needs };
}

function takeSnapshot(now: number): AwaySnapshot {
  const { xp, needs } = readCurrent(now);
  const needLevels: AwaySnapshot['needs'] = {};
  for (const need of needs) if (need.level != null) needLevels[need.id] = need.level;
  return { at: now, xp, needs: needLevels };
}

/** Compare with the snapshot from the last time the app was left, show what decayed, then save a fresh snapshot. */
function checkSinceLastOpen() {
  const now = Date.now();
  const store = useAwayStore.getState();
  const { xp, needs } = readCurrent(now);
  if (store.snapshot && store.report == null) {
    const report = buildAwayReport(store.snapshot, xp, needs);
    if (!isAwayReportEmpty(report)) store.showReport(report);
  }
  store.setSnapshot(takeSnapshot(now));
}

/** Settings "Preview": the dialog with sample losses on real behaviors and needs. */
export function showAwayPreview() {
  const now = Date.now();
  const { xp, needs } = readCurrent(now);
  const report = buildAwayPreviewReport(xp, needs, now);
  if (!isAwayReportEmpty(report)) useAwayStore.getState().showReport(report, true);
}

/** Shows the "While you were away" dialog on app open when behaviors or needs decayed since the last open. */
export function useAwayReport(storesReady: boolean) {
  useEffect(() => {
    if (!storesReady) return;
    checkSinceLastOpen();
    let previous = AppState.currentState;
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'background') useAwayStore.getState().setSnapshot(takeSnapshot(Date.now()));
      else if (state === 'active' && previous === 'background') checkSinceLastOpen();
      previous = state;
    });
    return () => subscription.remove();
  }, [storesReady]);
}
