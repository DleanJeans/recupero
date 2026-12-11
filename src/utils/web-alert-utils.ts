/** A button as passed to React Native's Alert.alert. */
export interface AlertButtonLike {
  text?: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

/**
 * The web has no native alert sheet (react-native-web's Alert.alert does nothing), so a confirm with buttons
 * becomes the browser's OK / Cancel. OK runs the main action: the destructive button, else the first button
 * that is not Cancel. Cancel (or closing it) runs the cancel button. Undefined = nothing to run.
 */
export function pickWebAlertButton(
  buttons: readonly AlertButtonLike[] | undefined,
  confirmed: boolean,
): AlertButtonLike | undefined {
  const list = buttons ?? [];
  if (!confirmed) return list.find(b => b.style === 'cancel');
  return list.find(b => b.style === 'destructive') ?? list.find(b => b.style !== 'cancel');
}

/** Whether the alert needs a choice (OK / Cancel) rather than a plain notice with one button. */
export function needsWebConfirm(buttons: readonly AlertButtonLike[] | undefined): boolean {
  return (buttons?.length ?? 0) > 1;
}

/** Text shown in the browser dialog: title, then the message on its own lines. */
export function webAlertText(title: string, message?: string): string {
  return message ? `${title}\n\n${message}` : title;
}
