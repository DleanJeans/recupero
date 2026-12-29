import { Alert } from 'react-native';

/** Asks before unsaved changes are thrown away. `onDiscard` runs only on Discard. */
export function confirmDiscard(onDiscard: () => void, onKeep?: () => void): void {
  Alert.alert('Discard changes?', 'Your changes will not be saved.', [
    { text: 'Keep editing', style: 'cancel', onPress: onKeep },
    { text: 'Discard', style: 'destructive', onPress: onDiscard },
  ]);
}

/** One step back: the header's Back or the phone's (GO_BACK), or a swipe (POP). Not a jump to another screen. */
export function isBackAction(action: { type: string }): boolean {
  return action.type === 'GO_BACK' || action.type === 'POP';
}

/** One form's values as text, to tell whether anything differs from when it opened. Unset fields count as missing. */
export function formSnapshot(values: unknown): string {
  return JSON.stringify(values) ?? '';
}
