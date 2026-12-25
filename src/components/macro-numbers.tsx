import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { MetadataField } from '../types/behavior';
import { Colors } from '../utils/colors';
import { isCalorieField } from '../utils/fridge-utils';
import { Text } from './text';

interface MacroNumbersProps {
  fields: MetadataField[];
  totals: Record<string, number>;
}

/** The first four macros as big numbers in a row. */
export function MacroNumbers({ fields, totals }: MacroNumbersProps) {
  return (
    <View style={styles.row}>
      {fields.slice(0, 4).map(field => (
        <View
          key={field.key}
          style={styles.cell}
        >
          <Text
            style={styles.value}
            numberOfLines={1}
          >
            {Math.round(totals[field.key] ?? 0).toLocaleString('en-US')}
          </Text>
          <Text
            style={styles.label}
            numberOfLines={1}
          >
            {isCalorieField(field) ? field.unit || field.label : `${field.label}${field.unit ? ` ${field.unit}` : ''}`}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', minWidth: 0 },
  value: { color: Colors.text.primary, fontSize: 19, fontWeight: '700' },
  label: { color: Colors.text.muted, fontSize: 12 },
});
