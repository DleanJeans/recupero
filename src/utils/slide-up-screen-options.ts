import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';

/**
 * Stack options for screens drawn in a ScreenFrame, which slides itself up from the bottom (the native slide is
 * fixed at ~400 ms on Android). The route keeps no native animation and a see-through background, presented over
 * the screen it was opened from: while the frame slides, that screen stays visible behind it instead of the
 * navigator's default light background flashing white over the part the frame has not covered yet.
 */
export const SLIDE_UP_SCREEN_OPTIONS = {
  animation: 'none',
  presentation: 'transparentModal',
  contentStyle: { backgroundColor: 'transparent' },
} as const satisfies NativeStackNavigationOptions;
