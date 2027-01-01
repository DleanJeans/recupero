import { Alert } from 'react-native';
import { useBehaviorStore } from '../src/store/behavior-store';
import { confirmTurnOffTwoMinute } from '../src/utils/sprint-turn-off';

vi.mock('react-native', () => ({ Alert: { alert: vi.fn() } }));
vi.mock('../src/store/behavior-store', () => {
  const updateBehavior = vi.fn();
  return { useBehaviorStore: { getState: () => ({ updateBehavior }) } };
});

describe('long press on the 2-minute timer button', () => {
  it('turns it off for that behavior only after confirming', () => {
    confirmTurnOffTwoMinute({ id: 'push', name: 'Push-ups' });
    const { updateBehavior } = useBehaviorStore.getState();
    expect(updateBehavior).not.toHaveBeenCalled();
    const buttons = vi.mocked(Alert.alert).mock.calls[0][2];
    buttons?.find(button => button.text === 'Turn off')?.onPress?.();
    expect(updateBehavior).toHaveBeenCalledWith('push', { twoMinute: false });
  });
});
