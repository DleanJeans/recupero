import React from 'react';
import { StyleSheet, View } from 'react-native';
import { buttonStyles } from '../../components/button';
import { useIsWide } from '../../hooks/use-wide-layout';

interface FabButtonRowProps {
  children: React.ReactNode;
  /** In normal flow (e.g. at the bottom of a side panel) instead of floating over the screen. */
  inline?: boolean;
}

export function FabButtonRow({ children, inline }: FabButtonRowProps) {
  const wide = useIsWide();
  return (
    <View style={[buttonStyles.fab, styles.row, inline && styles.inline, wide && !inline && styles.wide]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: 0,
    flexDirection: 'row',
    // A full-width child (e.g. Ride it out) drops to its own line instead of being clipped
    flexWrap: 'wrap',
    rowGap: 12,
    // Taller items (e.g. the Log button with a bonus chip above it) grow upward; the rest stay at the bottom
    alignItems: 'flex-end',
    gap: 12,
    bottom: 16,
  },
  // Wide windows: the buttons keep to the right instead of spanning the page
  wide: { left: 'auto' },
  // Explicit values: on the web `undefined` doesn't override the FAB's absolute offsets.
  inline: {
    position: 'relative',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    flexBasis: 'auto',
    marginHorizontal: 16,
  },
});
