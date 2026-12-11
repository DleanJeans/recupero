import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import type { CravingLog } from '../../../types/craving';
import { Colors } from '../../../utils/colors';
import type { CravingTone } from '../../../utils/craving-tone';
import { formatStopwatchDuration } from '../../../utils/stopwatch-utils';

const MAX_BARS = 12;
const SIZE = 140;
const RING = 6;

interface RideStopwatchProps {
  craving: CravingLog;
  elapsedMs: number;
  tone: CravingTone;
  /** Longest past ride for this behaviour; shown under the stopwatch when given. */
  longestMs?: number;
}

/** One half of the progress ring: an arc of a bordered circle, rotated so `startDeg` (clockwise from 12 o'clock) is where it begins. */
function HalfArc({ side, startDeg, color }: { side: 'left' | 'right'; startDeg: number; color: string }) {
  return (
    <View style={[styles.clip, side === 'right' ? styles.clipRight : styles.clipLeft]}>
      <View
        style={[
          styles.arc,
          side === 'right' ? styles.arcInRight : styles.arcInLeft,
          { borderTopColor: color, borderRightColor: color, transform: [{ rotate: `${45 + startDeg}deg` }] },
        ]}
      />
    </View>
  );
}

/** Ring that fills clockwise from the top; progress runs 0 to 1. */
export function ProgressRing({ progress, color }: { progress: number; color: string }) {
  const p = Math.min(1, Math.max(0, progress));
  return (
    <>
      <View style={styles.track} />
      {p > 0 && (
        <HalfArc
          side="right"
          startDeg={Math.min(p, 0.5) * 360 - 180}
          color={color}
        />
      )}
      {p > 0.5 && (
        <HalfArc
          side="left"
          startDeg={(p - 0.5) * 360}
          color={color}
        />
      )}
    </>
  );
}

/** Stopwatch counting up from the start of the craving, with a ring that fills toward the usual peak and the urge ratings beside it. */
export function RideStopwatch({ craving, elapsedMs, tone, longestMs }: RideStopwatchProps) {
  const progress = craving.rideMs > 0 ? elapsedMs / craving.rideMs : 1;
  const pastPeak = progress >= 1;
  const bars = craving.ratings.slice(-MAX_BARS);
  const toBeat = longestMs != null && longestMs > elapsedMs ? longestMs - elapsedMs : undefined;

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <View style={styles.circle}>
          <ProgressRing
            progress={progress}
            color={pastPeak ? Colors.type.desirable : tone.accent}
          />
          <Text style={styles.time}>{formatStopwatchDuration(elapsedMs)}</Text>
          <Text style={[styles.caption, pastPeak && styles.captionPast]}>
            {pastPeak ? 'past the usual peak' : `peak usually fades\nby ${formatStopwatchDuration(craving.rideMs)}`}
          </Text>
        </View>
        <View style={styles.chart}>
          <Text style={styles.chartLabel}>{tone.urgeChartLabel}</Text>
          <View style={styles.bars}>
            {bars.length === 0 ? (
              <Text style={styles.empty}>Rate it below as it changes.</Text>
            ) : (
              bars.map((rating, index) => (
                <View
                  key={rating.ts}
                  style={[
                    styles.bar,
                    {
                      height: `${rating.level * 20}%`,
                      backgroundColor: index === bars.length - 1 ? tone.accent : tone.accentDim,
                    },
                  ]}
                />
              ))
            )}
          </View>
        </View>
      </View>
      {longestMs != null && (
        <Text style={styles.best}>
          Longest ride: <Text style={styles.bestTime}>{formatStopwatchDuration(longestMs)}</Text>
          {pastPeak && toBeat != null ? ` · ${formatStopwatchDuration(toBeat)} to beat it` : ''}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  circle: {
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  track: {
    position: 'absolute',
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: RING,
    borderColor: Colors.bg.input,
  },
  clip: { position: 'absolute', top: 0, width: SIZE / 2, height: SIZE, overflow: 'hidden' },
  clipRight: { left: SIZE / 2 },
  clipLeft: { left: 0 },
  arc: {
    position: 'absolute',
    top: 0,
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: RING,
    borderColor: 'transparent',
  },
  arcInRight: { left: -SIZE / 2 },
  arcInLeft: { left: 0 },
  time: { color: Colors.text.primary, fontSize: 30, fontWeight: '700', fontVariant: ['tabular-nums'] },
  caption: { color: Colors.text.muted, fontSize: 11, textAlign: 'center' },
  captionPast: { color: Colors.type.desirable, fontWeight: '600' },
  chart: { flex: 1, gap: 8 },
  chartLabel: { color: Colors.text.faint, fontSize: 11, fontWeight: '700', letterSpacing: 0.7 },
  bars: { height: 64, flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  bar: {
    flex: 1,
    maxWidth: 28,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  empty: { color: Colors.text.faint, fontSize: 12, alignSelf: 'center' },
  best: { color: Colors.text.muted, fontSize: 12, paddingHorizontal: 4 },
  bestTime: { color: Colors.text.secondary, fontWeight: '600' },
});
