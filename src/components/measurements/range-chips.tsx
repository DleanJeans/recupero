import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { MeasurementRange } from '../../types/measurement';
import { Colors } from '../../utils/colors';
import { Text } from '../text';

const RANGES: ReadonlyArray<{ value: MeasurementRange; label: string }> = [
  { value: 30, label: '1M' },
  { value: 90, label: '3M' },
  { value: 0, label: 'All' },
];

interface RangeChipsProps {
  value: MeasurementRange;
  onChange: (range: MeasurementRange) => void;
}

/** 1M / 3M / All. Stateless. */
export function RangeChips({ value, onChange }: RangeChipsProps) {
  return (
    <View style={styles.row}>
      {RANGES.map(range => (
        <Pressable
          key={range.label}
          onPress={() => onChange(range.value)}
          style={[styles.chip, value === range.value && styles.chipOn]}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityState={{ selected: value === range.value }}
        >
          <Text style={[styles.text, value === range.value && styles.textOn]}>{range.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4 },
  chip: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3 },
  chipOn: { backgroundColor: Colors.bg.elevated },
  text: { color: Colors.text.muted, fontSize: 12, fontWeight: '700' },
  textOn: { color: Colors.text.primary },
});
