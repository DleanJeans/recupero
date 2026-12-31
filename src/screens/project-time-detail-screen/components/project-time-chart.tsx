import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import type { TimeBucket } from '../../../utils/project-time-utils';
import { formatHours } from '../../../utils/time-utils';

const PLOT_HEIGHT = 156;

interface Props {
  buckets: TimeBucket[];
  /** One per bucket. */
  columns: { total: number; byBehavior: Record<string, number> }[];
  /** Behaviors from the bottom of a column up. */
  behaviors: { id: string; color: string }[];
}

/** A project's time in columns, split by behavior. Tap (or point at) one to read it. */
export function ProjectTimeChart({ buckets, columns, behaviors }: Props) {
  const [picked, setPicked] = useState<number>();
  const max = Math.max(...columns.map(column => column.total));
  const best = columns.findIndex(column => column.total === max);
  const shown = picked != null && picked < buckets.length ? picked : undefined;
  const reading =
    shown != null
      ? `${buckets[shown].name}: ${formatHours(columns[shown].total)}`
      : max > 0
        ? `Most: ${buckets[best].name}, ${formatHours(max)}`
        : 'No time logged here';

  return (
    <View>
      <Text
        style={styles.reading}
        numberOfLines={1}
      >
        {reading}
      </Text>
      <View style={styles.plot}>
        {columns.map((column, index) => (
          <Pressable
            key={buckets[index].from}
            style={[styles.column, index === shown && styles.columnOn]}
            onPress={() => setPicked(index)}
            onHoverIn={() => setPicked(index)}
            accessibilityRole="button"
            accessibilityLabel={`${buckets[index].name}, ${formatHours(column.total)}`}
          >
            {/* Top one first: the column is drawn from the bottom */}
            {[...behaviors].reverse().map(({ id, color }) => {
              const ms = column.byBehavior[id];
              return ms ? (
                <View
                  key={id}
                  style={[styles.part, { height: Math.max(2, (ms / max) * PLOT_HEIGHT), backgroundColor: color }]}
                />
              ) : null;
            })}
          </Pressable>
        ))}
      </View>
      <View style={styles.labels}>
        {buckets.map(bucket => (
          <View
            key={bucket.from}
            style={styles.labelSlot}
          >
            {bucket.label ? (
              <Text
                style={styles.label}
                numberOfLines={1}
              >
                {bucket.label}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  reading: { color: Colors.text.muted, fontSize: 13, marginBottom: 10 },
  plot: {
    flexDirection: 'row',
    gap: 2,
    // Room for the gaps between a column's parts
    height: PLOT_HEIGHT + 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.dim,
  },
  column: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'flex-end', gap: 2, borderRadius: 4 },
  columnOn: { backgroundColor: Colors.bg.input },
  part: { width: '72%', maxWidth: 24, borderRadius: 2 },
  labels: { flexDirection: 'row', gap: 2, height: 16, marginTop: 5 },
  labelSlot: { flex: 1, minWidth: 0, alignItems: 'center', overflow: 'visible' },
  // Wider than a narrow column, so a day's number or an hour isn't cut off
  label: { width: 44, textAlign: 'center', color: Colors.text.muted, fontSize: 11 },
});
