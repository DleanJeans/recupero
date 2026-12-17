import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Text } from '../../../components/text';
import type { BehaviorEntry, LogEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { getSleepQualityFactor } from '../../../utils/need-utils';
import { formatDuration, formatTime } from '../../../utils/time-utils';

const STAGES = [
  { key: 'deepMinutes', label: 'Deep', color: Colors.sleepStage.deep },
  { key: 'remMinutes', label: 'REM', color: Colors.sleepStage.rem },
  { key: 'lightMinutes', label: 'Light', color: Colors.sleepStage.light },
  { key: 'awakeMinutes', label: 'Awake', color: Colors.sleepStage.awake },
] as const;

const formatMinutes = (minutes: number) => formatDuration(Math.round(minutes) * 60_000);

/** Fitbit sleep on the Routines timeline: time asleep, stage bar with times, and the quality factor. */
export function HomeTimelineSleepCard({ behavior, log }: { behavior: BehaviorEntry; log: LogEntry }) {
  const sleep = log.sleep;
  if (!sleep) return null;
  const stages = STAGES.map(stage => ({ ...stage, minutes: sleep[stage.key] ?? 0 })).filter(stage => stage.minutes > 0);
  const hasStages = sleep.deepMinutes != null || sleep.remMinutes != null;
  return (
    <View style={styles.card}>
      <View style={styles.head}>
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
        <Text
          style={styles.duration}
          numberOfLines={1}
        >
          {formatMinutes(sleep.asleepMinutes)}
        </Text>
      </View>
      {stages.length > 0 && (
        <>
          <View style={styles.bar}>
            {stages.map(stage => (
              <View
                key={stage.key}
                style={{ flex: stage.minutes, backgroundColor: stage.color }}
              />
            ))}
          </View>
          <View style={styles.legend}>
            {stages
              .filter(stage => stage.key !== 'awakeMinutes')
              .map(stage => (
                <View
                  key={stage.key}
                  style={styles.legendItem}
                >
                  <View style={[styles.dot, { backgroundColor: stage.color }]} />
                  <Text
                    style={styles.legendText}
                    numberOfLines={1}
                  >
                    {stage.label} <Text style={styles.legendValue}>{formatMinutes(stage.minutes)}</Text>
                  </Text>
                </View>
              ))}
          </View>
        </>
      )}
      <Text
        style={styles.math}
        numberOfLines={1}
      >
        {formatTime(log.timestamp, false)} → {formatTime(log.endTimestamp ?? log.timestamp, false)}
        {hasStages ? ' · quality ' : ''}
        {hasStages && <Text style={styles.factor}>×{getSleepQualityFactor(sleep).toFixed(2)}</Text>}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 0,
    gap: 8,
    marginVertical: 4,
    marginLeft: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: Colors.bg.card,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { flex: 1, color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  duration: {
    flexShrink: 0,
    minWidth: 28,
    textAlign: 'right',
    color: Colors.text.muted,
    fontSize: 13,
    fontWeight: '600',
  },
  bar: { flexDirection: 'row', height: 6, gap: 2, borderRadius: 3, overflow: 'hidden' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 2 },
  legendText: { color: Colors.text.muted, fontSize: 12, fontVariant: ['tabular-nums'] },
  legendValue: { color: Colors.text.secondary, fontWeight: '600' },
  math: { color: Colors.text.muted, fontSize: 13, fontVariant: ['tabular-nums'] },
  factor: { color: Colors.energy, fontWeight: '600' },
});
