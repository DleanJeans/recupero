import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import type { RootStackParamList } from '../types/navigation';
import { getEscapeAction, isTextEntryElement } from '../utils/web-escape-utils';

/** Web only: Esc goes back like the back button, after closing open dialogs and leaving text fields. */
export function useWebEscapeBack(navigationRef: NavigationContainerRefWithCurrent<RootStackParamList>): void {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const active = document.activeElement;
      const action = getEscapeAction({
        handled: event.defaultPrevented,
        overlayOpen: document.querySelector('[aria-modal="true"]') != null,
        typing: isTextEntryElement(active),
        canGoBack: navigationRef.isReady() && navigationRef.canGoBack(),
      });
      if (action === 'blur') (active as HTMLElement).blur();
      else if (action === 'back') navigationRef.goBack();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [navigationRef]);
}
