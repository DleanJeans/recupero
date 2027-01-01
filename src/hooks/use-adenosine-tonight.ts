import { useAdenosineStore } from '../store/adenosine-store';
import { type AdenosineState, getTonightBuildup } from '../utils/adenosine-utils';
import { getUsualSleep } from '../utils/cooldown-notification-utils';
import { getWakeIndex } from '../utils/wake-bonus-utils';

/** Buildup at your usual bedtime tonight if you stay up until then. Undefined with too few nights logged to know it. */
export function useAdenosineTonight(adenosine: AdenosineState & { now: number }) {
  const model = useAdenosineStore(state => state.model);
  const maxHours = useAdenosineStore(state => state.maxHours);
  const clearPerHour = useAdenosineStore(state => state.clearPerHour);
  // The index follows the sleep logs, which re-render the level it is counted from too.
  const usual = getUsualSleep(getWakeIndex()?.anchors ?? [], adenosine.now);
  return usual && getTonightBuildup(adenosine, usual.start, { model, maxHours, clearPerHour }, adenosine.now);
}
