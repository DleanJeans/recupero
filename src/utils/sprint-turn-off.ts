import { Alert } from 'react-native';
import { useBehaviorStore } from '../store/behavior-store';
import type { BehaviorEntry } from '../types/behavior';

/** Asks before hiding the 2-minute timer button on one behaviour (long press on the button). */
export function confirmTurnOffTwoMinute(behavior: Pick<BehaviorEntry, 'id' | 'name'>): void {
  Alert.alert(
    'Turn off 2-minute timer?',
    `For ${behavior.name} only. You can turn it back on by editing the behavior.`,
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Turn off',
        style: 'destructive',
        onPress: () => useBehaviorStore.getState().updateBehavior(behavior.id, { twoMinute: false }),
      },
    ],
  );
}
