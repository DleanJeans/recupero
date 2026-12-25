import React from 'react';
import { StyleSheet } from 'react-native';
import { Colors } from '../../utils/colors';
import { Text } from '../text';

interface WidgetValueProps {
  value: string;
  /** Smaller grey text after it, e.g. " / 30m". */
  unit?: string;
  color?: string;
  size?: number;
}

/** The big number of a widget, always on one line. */
export function WidgetValue({ value, unit, color = Colors.text.primary, size = 26 }: WidgetValueProps) {
  return (
    <Text
      style={[styles.value, { color, fontSize: size }]}
      numberOfLines={1}
      adjustsFontSizeToFit
    >
      {value}
      {unit ? <Text style={styles.unit}>{unit}</Text> : null}
    </Text>
  );
}

const styles = StyleSheet.create({
  value: { fontWeight: '700', letterSpacing: -0.5, marginTop: 'auto' },
  unit: { color: Colors.text.muted, fontSize: 14, fontWeight: '600', letterSpacing: 0 },
});
