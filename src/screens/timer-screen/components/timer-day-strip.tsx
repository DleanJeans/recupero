import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useSettingsStore } from '../../../store/settings-store';
import type { BehaviorEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { formatDuration } from '../../../utils/time-utils';
import {
  getDayStripHourLabels,
  getDayStripSegments,
  getOperationalDayStart,
  getRecentDailyAverageMs,
  getTodayTimedLogs,
  getTotalLogDurationMs,
} from '../../../utils/timer-utils';

interface TimerDayStripProps {
  behavior: BehaviorEntry;
  /** Start of the segment still on the clock (running or stopped, not yet logged). */
  currentStart: number | undefined;
  currentElapsedMs: number;
}

/** Today's sessions of the timed behaviour on a strip across the day, with today's total and the 7-day average. */
export function TimerDayStrip({ behavior, currentStart, currentElapsedMs }: TimerDayStripProps) {
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  // Recompute when a log is added or edited, not on every tick of the clock.
  const { logs, dayStart, averageMs } = useMemo(() => {
    const now = Date.now();
    return {
      logs: getTodayTimedLogs(behavior, now, dayCutoffHour),
      dayStart: getOperationalDayStart(now, dayCutoffHour),
      averageMs: getRecentDailyAverageMs(behavior, now, dayCutoffHour),
    };
  }, [behavior, dayCutoffHour]);
  const current = currentStart == null ? undefined : { start: currentStart, end: currentStart + currentElapsedMs };
  const segments = getDayStripSegments(logs, dayStart, current);
  const totalMs = getTotalLogDurationMs(logs) + (currentStart != null ? currentElapsedMs : 0);
  const labels = getDayStripHourLabels(dayCutoffHour);
  const nowShare = Math.min(1, Math.max(0, (Date.now() - dayStart) / (24 * 60 * 60 * 1000)));

  return (
    <View style={styles.container}>
      <View style={styles.headRow}>
        <Text
          style={styles.heading}
          numberOfLines={1}
        >
          Today · {formatDuration(totalMs)}
        </Text>
        <Text
          style={styles.average}
          numberOfLines={1}
        >
          7-day avg <Text style={styles.averageValue}>{formatDuration(averageMs)}</Text>
        </Text>
      </View>
      <View style={styles.track}>
        {segments.map(segment => (
          <View
            key={segment.key}
            style={[
              styles.segment,
              segment.current && styles.segmentCurrent,
              { left: `${segment.left * 100}%`, width: `${segment.width * 100}%` },
            ]}
          />
        ))}
        <View style={[styles.nowLine, { left: `${nowShare * 100}%` }]} />
      </View>
      <View style={styles.labels}>
        {labels.map((label, index) => (
          <Text
            // biome-ignore lint/suspicious/noArrayIndexKey: the first and last labels repeat the same hour
            key={index}
            style={styles.label}
          >
            {label}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  headRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  heading: {
    color: Colors.text.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  average: { color: Colors.text.muted, fontSize: 13, flexShrink: 0 },
  averageValue: { color: Colors.text.primary, fontWeight: '700' },
  track: { height: 26, borderRadius: 8, backgroundColor: Colors.bg.input, position: 'relative' },
  segment: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    minWidth: 3,
    borderRadius: 4,
    backgroundColor: Colors.text.muted,
  },
  segmentCurrent: { backgroundColor: Colors.type.desirable },
  nowLine: {
    position: 'absolute',
    top: -4,
    bottom: -4,
    width: 2,
    marginLeft: -1,
    backgroundColor: Colors.text.primary,
    opacity: 0.5,
  },
  labels: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { color: Colors.text.faint, fontSize: 11, fontVariant: ['tabular-nums'] },
});
