import { useEffect, useRef } from 'react';
import type { TextInput } from 'react-native';

/** Long enough for the screen to finish sliding in: Android drops the keyboard of an input focused mid-transition. */
const AUTO_FOCUS_DELAY_MS = 350;

/** A ref for a text input that should take focus, and show the keyboard, shortly after it appears. */
export function useAutoFocus(enabled: boolean | undefined) {
  const ref = useRef<TextInput>(null);
  useEffect(() => {
    if (!enabled) return undefined;
    const timer = setTimeout(() => ref.current?.focus(), AUTO_FOCUS_DELAY_MS);
    return () => clearTimeout(timer);
  }, [enabled]);
  return ref;
}
