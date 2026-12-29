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

/**
 * For screens with a slider, a map or a canvas: from iOS 26 a swipe to the right anywhere on the page goes back, so
 * dragging one of those to the right closed the screen. This keeps the swipe to the left edge. Only iPhone reads it.
 */
export const EDGE_SWIPE_SCREEN_OPTIONS = {
  fullScreenGestureEnabled: false,
} as const satisfies NativeStackNavigationOptions;

/**
 * iPhone draws these as ordinary pushed screens, with swipe back. A transparent modal there covers the whole app: the
 * sidebar can't open over it and it has no swipe, so there is no way out. Swipe from the edge only, so dragging rooms
 * and spots on the Tidiness map doesn't leave the screen.
 */
export const IOS_SLIDE_UP_SCREEN_OPTIONS = EDGE_SWIPE_SCREEN_OPTIONS;

export function getSlideUpScreenOptions(os: string): NativeStackNavigationOptions {
  return os === 'ios' ? IOS_SLIDE_UP_SCREEN_OPTIONS : SLIDE_UP_SCREEN_OPTIONS;
}

/** Whether ScreenFrame slides itself. iPhone's own push does the moving there. */
export function screenFrameSlides(os: string): boolean {
  return os !== 'ios';
}
