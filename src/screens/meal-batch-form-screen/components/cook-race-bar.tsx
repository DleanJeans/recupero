import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import type { CookRaceStats } from '../../../utils/cook-race-utils';
import { getRaceProgress } from '../../../utils/cook-race-utils';
import { formatClockDuration } from '../../../utils/time-utils';

interface CookRaceBarProps {
  stats: CookRaceStats;
  /** Time on the clock so far (running) or the whole session (stopped). */
  elapsedMs: number;
  running: boolean;
}

/** Minigame under "Cooked as": a bar that fills toward the last time cooking this dish; finish before it is full. */
export function CookRaceBar({ stats, elapsedMs, running }: CookRaceBarProps) {
  const { lastMs, bestMs } = stats;
  if (lastMs == null) return null;
  const progress = getRaceProgress(elapsedMs, lastMs);
  const over = progress > 1;
  const color = over ? '#f87171' : progress > 0.85 ? '#facc15' : '#4ade80';
  const diff = formatClockDuration(Math.abs(lastMs - elapsedMs));
  const message = running
    ? over
      ? `Over last time by ${diff}`
      : `${diff} left to beat last time`
    : over
      ? `Slower than last time by ${diff}`
      : `${diff} faster than last time`;
  return (
    <View style={styles.wrap}>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.min(progress, 1) * 100}%`, backgroundColor: color }]} />
      </View>
      <View style={styles.labels}>
        <Text
          style={[styles.message, { color }]}
          numberOfLines={1}
        >
          {message}
        </Text>
        <Text
          style={styles.last}
          numberOfLines={1}
        >
          {`Last ${formatClockDuration(lastMs)}${bestMs != null && bestMs < lastMs ? ` · Best ${formatClockDuration(bestMs)}` : ''}`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 5 },
  track: { height: 8, borderRadius: 4, backgroundColor: Colors.bg.input, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  labels: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  message: { flexShrink: 1, fontSize: 12, fontWeight: '700' },
  last: { flexShrink: 0, color: Colors.text.muted, fontSize: 12 },
});
