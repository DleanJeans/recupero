import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { canShowTimerOverlay, isTimerOverlayHidden, setTimerOverlayShown } from '../utils/launch-app';

const read = () => ({ hidden: isTimerOverlayHidden(), allowed: canShowTimerOverlay() });

/**
 * Whether the user hid the floating timer (null on builds that can't say) and whether Android lets it show. Read again
 * whenever the screen or the app comes back, since it can be dismissed over another app or from its notification.
 */
export function useTimerOverlayChoice() {
  const [state, setState] = useState(read);

  useFocusEffect(
    useCallback(() => {
      const refresh = () => setState(read());
      refresh();
      const change = AppState.addEventListener('change', next => {
        if (next === 'active') refresh();
      });
      // The notification shade closing over Recupero is a focus, not a change. Android only: web throws on it.
      const focus = Platform.OS === 'android' ? AppState.addEventListener('focus', refresh) : undefined;
      return () => {
        change.remove();
        focus?.remove();
      };
    }, []),
  );

  const setShown = useCallback((shown: boolean) => {
    setTimerOverlayShown(shown);
    setState(read());
  }, []);

  return { ...state, setShown };
}
