import React from 'react';
import { StyleSheet } from 'react-native';
import { Colors } from '../../utils/colors';
import { Text } from '../text';

/** What to do when a widget has nothing to show yet. */
export function WidgetHint({ children }: { children: string }) {
  return (
    <Text
      style={styles.hint}
      numberOfLines={3}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  hint: { color: Colors.text.muted, fontSize: 13, lineHeight: 18, marginTop: 6 },
});
