import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import type { BodyUnits, MeasurementDef, MeasurementEntry, WeightGoalDirection } from '../../../types/measurement';
import { Colors } from '../../../utils/colors';
import {
  changeSince,
  formatChange,
  formatMeasuredAgo,
  formatMeasurement,
  getLatest,
  getSeries,
  isTowardGoal,
} from '../../../utils/measurement-utils';

interface MeasurementListProps {
  defs: readonly MeasurementDef[];
  entries: readonly MeasurementEntry[];
  from: number;
  rangeLabel: string;
  now: number;
  units: BodyUnits;
  direction: WeightGoalDirection;
  onOpen: (id: string) => void;
}

/** One row per tape measurement: latest value, how long ago, change over the range. Stateless. */
export function MeasurementList({
  defs,
  entries,
  from,
  rangeLabel,
  now,
  units,
  direction,
  onOpen,
}: MeasurementListProps) {
  return (
    <View style={styles.list}>
      {defs.map((def, index) => {
        const series = getSeries(entries, def.id);
        const latest = getLatest(series);
        const change = changeSince(series, from);
        const good = change != null && isTowardGoal(change, def, direction);
        return (
          <Pressable
            key={def.id}
            style={[styles.row, index > 0 && styles.divider]}
            onPress={() => onOpen(def.id)}
            accessibilityRole="button"
          >
            <View style={styles.name}>
              <Text
                style={styles.title}
                numberOfLines={1}
              >
                {def.name}
              </Text>
              <Text
                style={styles.sub}
                numberOfLines={1}
              >
                {latest ? formatMeasuredAgo(latest.ts, now) : 'Not measured yet'}
              </Text>
            </View>
            {latest && (
              <View style={styles.values}>
                <Text
                  style={styles.value}
                  numberOfLines={1}
                >
                  {formatMeasurement(latest.value, def.unit, units)}
                </Text>
                {change != null && (
                  <Text
                    style={[styles.change, good && styles.good]}
                    numberOfLines={1}
                  >
                    {`${formatChange(change, def.unit, units)} · ${rangeLabel}`}
                  </Text>
                )}
              </View>
            )}
            <Ionicons
              name="chevron-forward"
              size={16}
              color={Colors.text.faint}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: Colors.bg.primary, borderRadius: 12, paddingHorizontal: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, minHeight: 52 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border.default },
  name: { flex: 1, minWidth: 0 },
  title: { color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
  sub: { color: Colors.text.faint, fontSize: 11 },
  values: { alignItems: 'flex-end', flexShrink: 0, minWidth: 64 },
  value: { color: Colors.text.primary, fontSize: 14, fontWeight: '700' },
  change: { color: Colors.text.muted, fontSize: 11, fontWeight: '700' },
  good: { color: Colors.type.desirable },
});
