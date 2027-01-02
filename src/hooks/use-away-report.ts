import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useAwayStore } from '../store/away-store';
import { useBehaviorStore } from '../store/behavior-store';
import { useNeedsStore } from '../store/needs-store';
import { useSettingsStore } from '../store/settings-store';
import { useTidinessStore } from '../store/tidiness-store';
import { useTimerStore } from '../store/timer-store';
import { getWakeBonusRuleKey, startWakeIndexSync } from '../store/wake-bonus-store';
import {
  type AwayReport,
  type AwaySnapshot,
  buildAwayPreviewReport,
  buildAwayReport,
  canCompareAwaySnapshot,
  filterLogsUpTo,
  getCooledDownItems,
  isAwayReportEmpty,
} from '../utils/away-report-utils';
import '../utils/home-stay-source';
import { readHomeStays } from '../utils/home-stay-utils';
import { computeNeedSnapshots } from '../utils/need-level-utils';
import { getEffectiveXp, XP_DECAY_RULE } from '../utils/xp-utils';

/** Effective XP of every behavior that can decay, and every need level, at `now`. A past `now` leaves out
 *  later logs, check-ins, tidiness marks and timers, so it shows the state as it was then. */
function readCurrent(now: number, past = false) {
  // XP includes the wake-up bonus, so the sleep index must be built first. Without this the first check on
  // app start ran before it and every bonus log looked like it had decayed.
  startWakeIndexSync();
  const store = useBehaviorStore.getState();
  const categories = store.categories;
  const behaviors = past ? filterLogsUpTo(store.behaviors, now) : store.behaviors;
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
      checkIns: past ? needsState.checkIns.filter(entry => entry.ts <= now) : needsState.checkIns,
      timerBehaviorId: past ? undefined : timer.lockedBehaviorId,
      timerStart: past ? undefined : timer.startTimestamp,
      timerStop: past ? undefined : timer.stopTimestamp,
      parkedTimers: past ? [] : timer.parked,
      tidySpots: tidiness.spots,
      tidyMarks: past ? tidiness.marks.filter(mark => mark.ts <= now) : tidiness.marks,
      homeStays: readHomeStays(now),
    },
    now,
  ).map(need => ({ id: need.id, level: need.level, cravingLine: need.config.cravingLine }));
  return { xp, needs };
}

function takeSnapshot(now: number, past = false, current = readCurrent(now, past)): AwaySnapshot {
  const { xp, needs } = current;
  const needLevels: AwaySnapshot['needs'] = {};
  for (const need of needs) if (need.level != null) needLevels[need.id] = need.level;
  return { at: now, xp, needs: needLevels, wakeKey: getWakeBonusRuleKey(), decayRule: XP_DECAY_RULE };
}

/** Cooldowns that ended between `since` and `now`. */
function readCooled(since: number, now: number) {
  return getCooledDownItems(useBehaviorStore.getState().behaviors, since, now, useSettingsStore.getState().hidePrivate);
}

/** Compare with the snapshot from the last time the app was left, show what decayed or cooled down, then save a fresh snapshot. */
function checkSinceLastOpen() {
  const now = Date.now();
  const store = useAwayStore.getState();
  const current = readCurrent(now);
  // Test branch only (REC-197): a report at every launch, as with real data
  if (process.env.EXPO_PUBLIC_REPRO === '1' && store.snapshot?.wakeKey === 'repro') {
    store.showReport({ ...buildAwayReport(store.snapshot, {}, [], now, []), needs: [{ needId: 'hunger', from: 90, to: 40, cravingLine: 50 }] });
    return;
  }
  if (store.snapshot && !store.open && canCompareAwaySnapshot(store.snapshot, getWakeBonusRuleKey())) {
    const report = buildAwayReport(store.snapshot, current.xp, current.needs, now, readCooled(store.snapshot.at, now));
    if (!isAwayReportEmpty(report)) store.showReport(report);
  }
  // Reuse what was just read: working it out again from every log doubled the time to open the app.
  store.setSnapshot(takeSnapshot(now, false, current));
}

/** Settings "Preview": the screen with sample losses on real behaviors and needs. */
export function showAwayPreview() {
  const now = Date.now();
  const { xp, needs } = readCurrent(now);
  const report = buildAwayPreviewReport(
    xp,
    needs,
    now,
    readCooled(0, now)
      .slice(0, 3)
      .map((item, index) => ({ ...item, endedAt: now - (index + 1) * 80 * 60_000 })),
  );
  if (!isAwayReportEmpty(report)) useAwayStore.getState().showPreview(report);
}

/** What dropped over the last `ms`: the state then (rebuilt from logs) against now. */
export function buildAwayWindowReport(ms: number): AwayReport {
  const now = Date.now();
  const { xp, needs } = readCurrent(now);
  return buildAwayReport(takeSnapshot(now - ms, true), xp, needs, now, readCooled(now - ms, now));
}

/** Opens the "While you were away" screen on app open when something decayed or cooled down since the last open. */
export function useAwayReport(storesReady: boolean) {
  useEffect(() => {
    if (!storesReady) return;
    checkSinceLastOpen();
    let previous = AppState.currentState;
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'background' && useAwayStore.getState().snapshot?.wakeKey !== 'repro') useAwayStore.getState().setSnapshot(takeSnapshot(Date.now()));
      else if (state === 'active' && previous === 'background') checkSinceLastOpen();
      previous = state;
    });
    return () => subscription.remove();
  }, [storesReady]);
}
