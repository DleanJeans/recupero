import React from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { useIsLandscape, useIsWide } from '../hooks/use-wide-layout';
import { contentMaxWidth, WIDE_CONTENT_MAX } from '../utils/wide-layout-utils';

interface WideContainerProps {
  /** Widest the content grows on wide windows before it centres. */
  maxWidth?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/** On wide windows, caps the content width and centres it. On phone portrait it is a plain full-width view. */
export function WideContainer({ maxWidth = WIDE_CONTENT_MAX, style, children }: WideContainerProps) {
  const wide = useIsWide();
  const landscape = useIsLandscape();
  return (
    <View style={[styles.base, wide && { maxWidth: contentMaxWidth(landscape, maxWidth) }, style]}>{children}</View>
  );
}

/**
 * Style for a ScrollView/FlatList contentContainerStyle: caps and centres the content on wide windows, at a reading
 * width in portrait. Pass `landscape` from useIsLandscape.
 */
export function wideContentStyle(wide: boolean, maxWidth = WIDE_CONTENT_MAX, landscape = true): ViewStyle | undefined {
  return wide ? { width: '100%', maxWidth: contentMaxWidth(landscape, maxWidth), alignSelf: 'center' } : undefined;
}

const styles = StyleSheet.create({
  base: { width: '100%', alignSelf: 'center' },
});
