import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useBehaviorStore } from '../store/behavior-store';
import { useLevelUpStore } from '../store/level-up-store';
import { useSettingsStore } from '../store/settings-store';
import type { BehaviorEntry } from '../types/behavior';
import { canCelebrateLevelUp, detectLevelUps, getLevelUpPreviewRange } from '../utils/level-up-utils';
import { getEffectiveXp } from '../utils/xp-utils';

function check(previous?: BehaviorEntry[], rebase = false) {
  const { dayCutoffHour, hidePrivate } = useSettingsStore.getState();
  const store = useLevelUpStore.getState();
  const result = detectLevelUps(useBehaviorStore.getState().behaviors, store.seen, {
    now: Date.now(),
    dayCutoffHour,
    hidePrivate,
    previous,
    rebase,
  });
  if (result.changed) store.setSeen(result.seen);
  if (result.events.length > 0) store.enqueue(result.events);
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
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') check(undefined, true);
    });
    return () => {
      unsubscribe();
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
    .behaviors.filter(b => canCelebrateLevelUp(b, hidePrivate))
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
