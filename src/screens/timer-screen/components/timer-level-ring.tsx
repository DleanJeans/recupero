import React from 'react';
import { StyleSheet, View } from 'react-native';
import { RankPill } from '../../../components/rank-pill';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import { getRank, getRankAccessibilityLabel, getRankColor, isTopRank } from '../../../utils/rank-utils';
import { formatStopwatchDuration } from '../../../utils/stopwatch-utils';
import { formatLevelEta, type TimerLevelProgress } from '../../../utils/timer-utils';
import { TimerStartTime } from './timer-start-time';

const RING_SIZE = 250;
const TICK_COUNT = 60;
const TICKS = Array.from({ length: TICK_COUNT }, (_, index) => index);

interface TimerLevelRingProps {
  progress: TimerLevelProgress;
  elapsedMs: number;
  /** Start of the running (or stopped) segment. Undefined when ready or paused. */
  startTimestamp: number | undefined;
  paused: boolean;
  onChangeStart: (timestamp: number) => void;
  /** Ring diameter; the ticks and clock scale with it. */
  size?: number;
}

/** Ring of ticks for the behaviour's level: dim = XP from before this segment, bright = this segment, grey = to go. */
export function TimerLevelRing({
  progress,
  elapsedMs,
  startTimestamp,
  paused,
  onChangeStart,
  size = RING_SIZE,
}: TimerLevelRingProps) {
  const scale = size / RING_SIZE;
  const sizeStyle = { width: size, height: size };
  const rankColor = getRankColor(progress.level);
  // Earlier XP is the rank color dimmed (about 45% opacity).
  const earlierColor = `${rankColor}73`;
  return (
    <View
      style={[styles.ring, sizeStyle]}
      accessibilityLabel={`${getRankAccessibilityLabel(progress.level)}, ${Math.floor(progress.xpInLevel)} of ${progress.xpForLevel} XP`}
    >
      {TICKS.map(index => {
        const position = (index + 0.5) / TICK_COUNT;
        const color =
          position <= progress.before ? earlierColor : position <= progress.now ? rankColor : Colors.bg.input;
        return (
          <View
            key={index}
            pointerEvents="none"
            style={[styles.tickArm, sizeStyle, { transform: [{ rotate: `${(index / TICK_COUNT) * 360}deg` }] }]}
          >
            <View style={[styles.tick, { backgroundColor: color, height: Math.round(16 * scale) }]} />
          </View>
        );
      })}
      <View style={styles.center}>
        <Text style={[styles.time, { fontSize: Math.round(48 * scale) }, paused && styles.timePaused]}>
          {paused ? 'Paused' : formatStopwatchDuration(elapsedMs)}
        </Text>
        <View style={styles.etaRow}>
          <RankPill
            level={progress.level}
            size="sm"
          />
          <Text style={[styles.eta, { color: getRankColor(progress.level + 1) }]}>
            {'→ '}
            {isTopRank(progress.level) ? 'Next level' : getRank(progress.level + 1)} in{' '}
            {formatLevelEta(progress.minutesToNext)}
          </Text>
        </View>
        {startTimestamp != null && (
          <View style={styles.startedRow}>
            <TimerStartTime
              startTimestamp={startTimestamp}
              onChange={onChangeStart}
            />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickArm: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
  },
  tick: {
    width: 5,
    height: 16,
    borderRadius: 3,
  },
  center: {
    alignItems: 'center',
    gap: 4,
  },
  time: {
    color: Colors.text.primary,
    fontSize: 48,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  timePaused: {
    color: Colors.text.muted,
    fontSize: 36,
  },
  eta: {
    color: Colors.type.desirable,
    fontSize: 14,
    fontWeight: '700',
  },
  etaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  startedRow: {
    marginTop: 2,
  },
});
