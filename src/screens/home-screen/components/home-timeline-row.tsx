import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Text } from '../../../components/text';
import type { DayLogEntry } from '../../../utils/behavior-utils';
import { Colors } from '../../../utils/colors';
import { getLogDurationMs, hasTimedLogRange } from '../../../utils/log-utils';
import { formatDuration, formatTime } from '../../../utils/time-utils';
import { HomeTimelineSleepCard } from './home-timeline-sleep-card';

interface HomeTimelineRowProps {
  entry: DayLogEntry;
  first: boolean;
  last: boolean;
  onEdit: (behaviorId: string, logId: string) => void;
}

/** One log on the Routines timeline: hh:mm, a node on the line, and the behaviour. Tap to edit the log. */
export function HomeTimelineRow({ entry, first, last, onEdit }: HomeTimelineRowProps) {
  const { behavior, log } = entry;
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={() => onEdit(behavior.id, log.id)}
      accessibilityRole="button"
      accessibilityLabel={`Edit ${behavior.name} log at ${formatTime(log.timestamp, false)}`}
    >
      <Text
        style={styles.time}
        numberOfLines={1}
      >
        {formatTime(log.timestamp, false)}
      </Text>
      <View style={styles.rail}>
        <View style={[styles.line, first && styles.lineHidden]} />
        <View style={styles.node} />
        <View style={[styles.line, last && styles.lineHidden]} />
      </View>
      {log.sleep ? (
        <HomeTimelineSleepCard
          behavior={behavior}
          log={log}
        />
      ) : (
        <View style={styles.card}>
          <BehaviorIcon
            behavior={behavior}
            size={24}
          />
          <Text
            style={styles.name}
            numberOfLines={1}
          >
            {behavior.name}
          </Text>
          {hasTimedLogRange(log) && (
            <Text
              style={styles.duration}
              numberOfLines={1}
            >
              {formatDuration(getLogDurationMs(log))}
            </Text>
          )}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: 16,
  },
  pressed: {
    opacity: 0.6,
  },
  time: {
    width: 52,
    flexShrink: 0,
    alignSelf: 'center',
    color: Colors.text.light,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  rail: {
    width: 24,
    alignItems: 'center',
  },
  line: {
    flex: 1,
    width: 2,
    backgroundColor: Colors.border.default,
  },
  lineHidden: {
    backgroundColor: 'transparent',
  },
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
  duration: {
    flexShrink: 0,
    minWidth: 28,
    textAlign: 'right',
    color: Colors.text.muted,
    fontSize: 13,
    fontWeight: '600',
  },
  name: {
    flex: 1,
    color: Colors.text.primary,
    fontSize: 15,
    fontWeight: '600',
  },
});
