import { Alert, type AlertButton, Platform } from 'react-native';
import { type AlertButtonLike, needsWebConfirm, pickWebAlertButton, webAlertText } from '../utils/web-alert-utils';

/**
 * react-native-web's Alert.alert is a no-op, so confirm buttons (Discard, Delete…) did nothing on the web.
 * Route alerts to the browser's alert / confirm instead. Imported once from App.tsx; phones are untouched.
 */
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  Alert.alert = (title: string, message?: string, buttons?: AlertButton[]) => {
    const choices = buttons as AlertButtonLike[] | undefined;
    const text = webAlertText(title, message);
    if (needsWebConfirm(choices)) {
      pickWebAlertButton(choices, window.confirm(text))?.onPress?.();
      return;
    }
    window.alert(text);
    choices?.[0]?.onPress?.();
  };
}
