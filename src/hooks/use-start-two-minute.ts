import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTimerStore } from '../store/timer-store';
import type { RootStackParamList } from '../types/navigation';
import { unlockSprintSound } from '../utils/sprint-alerts';
import { getBehaviorTimers } from '../utils/timer-utils';

/** A behaviour's 2-minute button. With a timer of it already on the clock, it opens that one instead. */
export function useStartTwoMinute(behaviorId: string) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const hasTimer = useTimerStore(s => getBehaviorTimers(s, s.parked, behaviorId).length > 0);

  const start = () => {
    unlockSprintSound();
    const timer = useTimerStore.getState();
    if (!hasTimer) timer.startSprint(behaviorId);
    else if (timer.lockedBehaviorId !== behaviorId) timer.switchTo(behaviorId);
    navigation.navigate('Timer');
  };

  return { hasTimer, start };
}
