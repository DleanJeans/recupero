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

/**
 * Web: the browser has already gone back one page when the app hears of it, so a screen that stays needs the address to
 * go forward again. Otherwise the next Back skips a page. Call it while the Back is being handled; the function it
 * returns does nothing when it wasn't the browser's Back.
 */
export function getBrowserBackUndo(): () => void {
  const browserBack = typeof window !== 'undefined' && window.event?.type === 'popstate';
  return () => {
    if (browserBack) window.history.forward();
  };
}

/** One form's values as text, to tell whether anything differs from when it opened. Unset fields count as missing. */
export function formSnapshot(values: unknown): string {
  return JSON.stringify(values) ?? '';
}
