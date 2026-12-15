import { useEffect } from 'react';
import { AppState, Vibration } from 'react-native';
import { useBehaviorStore } from '../store/behavior-store';
import { useRestTimerStore } from '../store/rest-timer-store';
import {
  cancelRestDoneNotification,
  REST_VIBRATION_PATTERN,
  scheduleRestDoneNotification,
} from '../utils/rest-timer-notifications';
import {
  findRestTrigger,
  getBehaviorRestAlert,
  getRestPhase,
  getRestTakenSec,
  type RestSession,
} from '../utils/rest-timer-utils';

let buzzTimer: ReturnType<typeof setTimeout> | undefined;

function onSessionChange(session: RestSession | undefined) {
  if (buzzTimer) clearTimeout(buzzTimer);
  buzzTimer = undefined;
  if (!session) {
    cancelRestDoneNotification().catch(() => {});
    return;
  }
  const behavior = useBehaviorStore.getState().behaviors.find(b => b.id === session.behaviorId);
  scheduleRestDoneNotification(session, behavior?.name ?? 'Workout').catch(() => {});
  const wait = session.endsAt - Date.now();
  if (wait > 0) {
    buzzTimer = setTimeout(() => {
      if (AppState.currentState === 'active') Vibration.vibrate(REST_VIBRATION_PATTERN);
    }, wait);
  }
}

/** Starts the rest timer when a set of a behaviour with it on is logged, saves the rest taken on that log, and
 *  keeps the "Rest over" push and the in-app buzz in step with the countdown. */
export function useRestTimer(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const rest = useRestTimerStore.getState();
    if (rest.session && getRestPhase(rest.session, Date.now()) === 'done') rest.clear();
    else if (rest.session) onSessionChange(rest.session);

    const unsubscribeBehaviors = useBehaviorStore.subscribe((state, prev) => {
      if (state.behaviors === prev.behaviors) return;
      const now = Date.now();
      const trigger = findRestTrigger(prev.behaviors, state.behaviors, state.categories, now);
      if (!trigger) return;
      const store = useRestTimerStore.getState();
      const taken = getRestTakenSec(store.session, now);
      if (taken != null) state.setLogRestSec(trigger.behaviorId, trigger.logId, taken);
      const behavior = state.behaviors.find(b => b.id === trigger.behaviorId);
      store.start({
        behaviorId: trigger.behaviorId,
        startedAt: now,
        endsAt: now + trigger.seconds * 1000,
        totalSec: trigger.seconds,
        alert: behavior ? getBehaviorRestAlert(behavior, state.categories) : undefined,
      });
    });
    const unsubscribeRest = useRestTimerStore.subscribe((state, prev) => {
      if (state.session !== prev.session) onSessionChange(state.session);
    });
    return () => {
      unsubscribeBehaviors();
      unsubscribeRest();
      if (buzzTimer) clearTimeout(buzzTimer);
    };
  }, [enabled]);
}
