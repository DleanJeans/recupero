import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useBehaviorStore } from '../store/behavior-store';
import { useLevelUpStore } from '../store/level-up-store';
import { useSettingsStore } from '../store/settings-store';
import { getWakeBonusRuleKey, startWakeIndexSync, useWakeBonusStore } from '../store/wake-bonus-store';
import type { BehaviorEntry } from '../types/behavior';
import { isApplyingCloudRecords } from '../utils/cloud-sync';
import {
  canCelebrateLevelUp,
  detectLevelUps,
  getLevelUpPreviewRange,
  sameSyncedLevels,
  syncedLevelsOf,
  withLoweredLevels,
  withSyncedLevels,
} from '../utils/level-up-utils';
import { presentRankUps } from '../utils/timer-live-notification';
import { getWakeIndexVersion } from '../utils/wake-bonus-utils';
import { getEffectiveXp, XP_DECAY_RULE } from '../utils/xp-utils';

/** Wake index version at the last check. */
let checkedWakeVersion = 0;

function check(previous?: BehaviorEntry[], rebase = false) {
  const { dayCutoffHour, hidePrivate } = useSettingsStore.getState();
  // XP depends on the wake-up bonus, so its index must be built before levels are compared
  startWakeIndexSync();
  const store = useLevelUpStore.getState();
  // Turning the bonus on (or changing it), or an update to the XP rules, moves XP at once: start the saved levels
  // over instead of celebrating (or missing) a jump that no log made.
  const ruleKey = `${getWakeBonusRuleKey()}|xp${XP_DECAY_RULE}`;
  const sameRule = store.wakeRuleKey === ruleKey;
  // Levels synced from other devices count as seen, so a rank up shown there isn't shown here again
  const seen = sameRule ? withSyncedLevels(store.seen, store.levels) : {};
  if (!sameRule) store.setWakeRuleKey(ruleKey);
  const bonusMoved = getWakeIndexVersion() !== checkedWakeVersion;
  checkedWakeVersion = getWakeIndexVersion();
  const result = detectLevelUps(useBehaviorStore.getState().behaviors, seen, {
    now: Date.now(),
    dayCutoffHour,
    hidePrivate,
    previous,
    rebase,
    bonusMoved,
  });
  if (result.changed || seen !== store.seen) store.setSeen(result.seen);
  const levels = syncedLevelsOf(result.seen);
  if (!sameSyncedLevels(store.levels, levels)) store.setLevels(levels);
  if (result.events.length === 0) return;
  store.enqueue(result.events);
  // Logged while Recupero is closed (e.g. app time): the dialog waits for the next open, so tell about it now.
  if (AppState.currentState === 'background') {
    presentRankUps(result.events).catch(error => console.warn('Rank-up alert failed', error));
  }
}

/** Queues a level-up dialog whenever a behavior reaches a new level: from a log in the app, an app usage sync,
 *  or logs added while the app was closed (caught on open against the saved levels). */
export function useLevelUpWatch(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    check(undefined, true);
    const unsubscribe = useBehaviorStore.subscribe((state, prev) => {
      if (state.behaviors !== prev.behaviors) check(prev.behaviors);
    });
    const unsubscribeWake = useWakeBonusStore.subscribe(() => check(undefined, true));
    // Levels from another device: fold them in so they're saved here too
    const unsubscribeLevels = useLevelUpStore.subscribe((state, prev) => {
      if (state.levels === prev.levels) return;
      // A rank the other device lost to decay is lost here too, or this device would put it back
      if (isApplyingCloudRecords()) {
        const lowered = withLoweredLevels(state.seen, prev, state);
        if (lowered !== state.seen) state.setSeen(lowered);
      }
      check();
    });
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') check(undefined, true);
    });
    return () => {
      unsubscribe();
      unsubscribeWake();
      unsubscribeLevels();
      subscription.remove();
    };
  }, [enabled]);
}

/** Settings "Preview": the dialog on the behavior with the most XP, filling from partway through the last level. */
export function showLevelUpPreview() {
  const { dayCutoffHour, hidePrivate } = useSettingsStore.getState();
  const now = Date.now();
  const candidates = useBehaviorStore
    .getState()
    .behaviors.filter(b => canCelebrateLevelUp(b, hidePrivate) && b.type !== 'undesirable')
    .map(behavior => ({ behavior, xp: getEffectiveXp(behavior, now, dayCutoffHour) }))
    .sort((a, b) => b.xp - a.xp);
  const top = candidates[0];
  if (!top) return;
  const { fromXp, toXp } = getLevelUpPreviewRange(top.xp);
  useLevelUpStore.getState().showPreview({ behaviorId: top.behavior.id, fromXp, toXp, at: now });
}

/** Plays the level-up dialog on one behavior (tap on its XP chip), for testing. */
export function showBehaviorLevelUpPreview(behaviorId: string) {
  const { dayCutoffHour } = useSettingsStore.getState();
  const behavior = useBehaviorStore.getState().behaviors.find(b => b.id === behaviorId);
  if (!behavior) return;
  const now = Date.now();
  const { fromXp, toXp } = getLevelUpPreviewRange(getEffectiveXp(behavior, now, dayCutoffHour));
  useLevelUpStore.getState().showPreview({ behaviorId, fromXp, toXp, at: now });
}
