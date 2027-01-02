import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../../utils/colors';
import { Text } from '../text';

interface PartButtonLabelProps {
  label: string;
  /** On a white button. */
  dark?: boolean;
  /** The icon before it. */
  children?: React.ReactNode;
}

/** An icon and a word inside a Button, on one line. */
export function PartButtonLabel({ label, dark, children }: PartButtonLabelProps) {
  return (
    <View style={styles.row}>
      {children}
      <Text
        style={[styles.label, dark && styles.dark]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  label: { color: Colors.text.primary, fontSize: 16, lineHeight: 21, fontWeight: '600', flexShrink: 1 },
  dark: { color: Colors.bg.dark },
});
