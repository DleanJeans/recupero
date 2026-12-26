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
  withoutEarly,
} from '../../../utils/measurement-utils';
import { formatReadyAt, type Readiness } from '../../../utils/muscle-utils';

interface MeasurementListProps {
  defs: readonly MeasurementDef[];
  entries: readonly MeasurementEntry[];
  from: number;
  rangeLabel: string;
  now: number;
  units: BodyUnits;
  direction: WeightGoalDirection;
  /** Readiness by measurement id, once any workout trains muscles. Undefined = not shown. */
  readiness?: Record<string, Readiness>;
  onOpen: (id: string) => void;
}

/** "Ready tomorrow 7:10 PM · Push-ups", "Ready · 9 days ago", or just when it was measured. */
function rowSubText(readiness: Readiness | undefined, measured: string, now: number): string {
  if (!readiness?.tracked) return measured;
  if (readiness.ready) return `Ready · ${measured}`;
  const when = readiness.readyAt != null ? ` ${formatReadyAt(readiness.readyAt, now)}` : '';
  return `Ready${when}${readiness.lastSet ? ` · ${readiness.lastSet.behaviorName}` : ''}`;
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
  readiness,
  onOpen,
}: MeasurementListProps) {
  return (
    <View style={styles.list}>
      {defs.map((def, index) => {
        const series = getSeries(entries, def.id);
        const latest = getLatest(series);
        const change = changeSince(withoutEarly(series), from);
        const ready = readiness?.[def.id];
        const measured = latest ? formatMeasuredAgo(latest.ts, now) : 'not measured yet';
        const good = change != null && isTowardGoal(change, def, direction);
        return (
          <Pressable
            key={def.id}
            style={[styles.row, index > 0 && styles.divider]}
            onPress={() => onOpen(def.id)}
            accessibilityRole="button"
          >
            {ready?.tracked && <View style={[styles.dot, ready.ready ? styles.dotReady : styles.dotWait]} />}
            <View style={styles.name}>
              <Text
                style={styles.title}
                numberOfLines={1}
              >
                {def.name}
              </Text>
              <Text
                style={[styles.sub, ready?.tracked && (ready.ready ? styles.good : styles.wait)]}
                numberOfLines={1}
              >
                {ready?.tracked ? rowSubText(ready, measured, now) : latest ? measured : 'Not measured yet'}
              </Text>
            </View>
            {latest && (
              <View style={styles.values}>
                <Text
                  style={styles.value}
                  numberOfLines={1}
                >
                  {latest.early && <Text style={styles.early}>Early </Text>}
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
  wait: { color: Colors.type.neutral },
  early: { color: Colors.type.neutral, fontSize: 11 },
  dot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  dotReady: { backgroundColor: Colors.type.desirable },
  dotWait: { backgroundColor: Colors.type.neutral },
});
