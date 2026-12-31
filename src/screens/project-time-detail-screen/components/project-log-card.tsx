import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Text } from '../../../components/text';
import type { BehaviorEntry, LogEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { formatHours, formatTimeRange } from '../../../utils/time-utils';

interface Props {
  behavior: BehaviorEntry;
  /** The behavior's name, or "Private". */
  name: string;
  log: LogEntry;
  ms: number;
  /** Time of this log that another one already counted. */
  countedMs: number;
  hour12: boolean;
  onPress: () => void;
  /** Shows a "Pick project" button. */
  onPickProject?: () => void;
}

/** One log of a project, from whichever behavior it is in. */
export function ProjectLogCard({ behavior, name, log, ms, countedMs, hour12, onPress, onPickProject }: Props) {
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <BehaviorIcon
        behavior={behavior}
        size={26}
      />
      <View style={styles.text}>
        <Text
          style={styles.time}
          numberOfLines={1}
        >
          {formatTimeRange(log.timestamp, log.endTimestamp, hour12)}
        </Text>
        <Text
          style={styles.hint}
          numberOfLines={1}
        >
          {name}
          {countedMs >= 60_000 ? `, ${formatHours(countedMs)} already counted` : ''}
        </Text>
      </View>
      {onPickProject ? (
        <Pressable
          style={({ pressed }) => [styles.pick, pressed && styles.pressed]}
          onPress={onPickProject}
          hitSlop={8}
          accessibilityRole="button"
        >
          <Text
            style={styles.pickText}
            numberOfLines={1}
          >
            Pick project
          </Text>
        </Pressable>
      ) : null}
      <Text
        style={styles.value}
        numberOfLines={1}
      >
        {formatHours(ms)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 6,
  },
  pressed: { opacity: 0.7 },
  text: { flex: 1, minWidth: 0 },
  time: { color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
  hint: { color: Colors.text.muted, fontSize: 12 },
  pick: {
    flexShrink: 0,
    backgroundColor: Colors.bg.elevated,
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  pickText: { color: Colors.text.secondary, fontSize: 12, fontWeight: '600' },
  value: {
    flexShrink: 0,
    minWidth: 32,
    textAlign: 'right',
    color: Colors.text.primary,
    fontSize: 14,
    fontWeight: '700',
  },
});
