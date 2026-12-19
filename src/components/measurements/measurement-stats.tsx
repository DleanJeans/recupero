import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../../utils/colors';
import { Text } from '../text';

export interface MeasurementStat {
  label: string;
  value: string;
  /** true = toward the goal (green). */
  good?: boolean;
}

/** A row of small figure tiles under a chart. Stateless. */
export function MeasurementStats({ stats }: { stats: readonly MeasurementStat[] }) {
  return (
    <View style={styles.row}>
      {stats.map(stat => (
        <View
          key={stat.label}
          style={styles.tile}
        >
          <Text
            style={styles.label}
            numberOfLines={1}
          >
            {stat.label}
          </Text>
          <Text
            style={[styles.value, stat.good && styles.good]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {stat.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  tile: {
    flex: 1,
    minWidth: 0,
    backgroundColor: Colors.bg.input,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  label: { color: Colors.text.faint, fontSize: 11 },
  value: { color: Colors.text.primary, fontSize: 16, fontWeight: '700' },
  good: { color: Colors.type.desirable },
});
