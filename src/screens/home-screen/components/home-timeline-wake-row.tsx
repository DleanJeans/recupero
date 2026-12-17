import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import type { DayLogEntry } from '../../../utils/behavior-utils';
import { Colors } from '../../../utils/colors';
import { formatTime } from '../../../utils/time-utils';

interface HomeTimelineWakeRowProps {
  entry: DayLogEntry;
  first: boolean;
  last: boolean;
  onEdit: (behaviorId: string, logId: string) => void;
}

/** The Wake Up node at the end of a synced sleep. Tap to open the sleep log. */
export function HomeTimelineWakeRow({ entry, first, last, onEdit }: HomeTimelineWakeRowProps) {
  const { behavior, log } = entry;
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={() => onEdit(behavior.id, log.id)}
      accessibilityRole="button"
      accessibilityLabel="Open sleep log"
    >
      <Text
        style={styles.time}
        numberOfLines={1}
      >
        {formatTime(log.endTimestamp ?? log.timestamp, false)}
      </Text>
      <View style={styles.rail}>
        <View style={[styles.line, first && styles.lineHidden]} />
        <View style={styles.node} />
        <View style={[styles.line, last && styles.lineHidden]} />
      </View>
      <View style={styles.card}>
        <Text style={styles.icon}>⏰</Text>
        <Text
          style={styles.name}
          numberOfLines={1}
        >
          Wake Up
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch', paddingHorizontal: 16 },
  pressed: { opacity: 0.6 },
  time: {
    width: 52,
    flexShrink: 0,
    alignSelf: 'center',
    color: Colors.text.light,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  rail: { width: 24, alignItems: 'center' },
  line: { flex: 1, width: 2, backgroundColor: Colors.border.default },
  lineHidden: { backgroundColor: 'transparent' },
  node: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.text.primary,
    borderWidth: 2,
    borderColor: Colors.bg.primary,
  },
  card: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 4,
    marginLeft: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: Colors.bg.card,
  },
  icon: { fontSize: 20, width: 24, textAlign: 'center' },
  name: { flex: 1, color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
});
