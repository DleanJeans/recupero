import React, { useMemo } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Text } from '../../../components/text';
import type { BehaviorEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { formatDuration } from '../../../utils/time-utils';
import { getDecayForGap, XP_PER_LOG } from '../../../utils/xp-utils';

interface Props {
  earlierMs: number;
  laterMs: number;
  /** When set, adds a red `−N XP` after the duration showing decay accrued in this gap. */
  xpDecay?: BehaviorEntry['xpDecay'];
  dayCutoffHour?: number;
  style?: ViewStyle;
}

export function LogGap({ earlierMs, laterMs, xpDecay, dayCutoffHour = 0, style }: Props) {
  const durationMs = Math.max(0, laterMs - earlierMs);
  const decayLabel = useMemo(() => {
    if (!xpDecay) return undefined;
    const lost = getDecayForGap(earlierMs, laterMs, xpDecay, dayCutoffHour);
    return lost > 0 ? `−${lost * XP_PER_LOG} XP` : undefined;
  }, [dayCutoffHour, earlierMs, laterMs, xpDecay]);

  // Back-to-back logs (no real gap): show the cards directly next to each other.
  if (durationMs < 60_000 && !decayLabel) return null;

  // One thin row: ── 2h 15m · −5 XP ──
  return (
    <View style={[styles.connector, style]}>
      <View style={styles.line} />
      <Text
        style={styles.text}
        numberOfLines={1}
      >
        {formatDuration(durationMs)}
        {decayLabel ? <Text style={styles.decayLabel}>{` · ${decayLabel}`}</Text> : null}
      </Text>
      <View style={styles.line} />
    </View>
  );
}

const styles = StyleSheet.create({
  connector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 28,
    height: 16,
  },
  line: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border.dim,
  },
  text: {
    color: Colors.text.faint,
    fontSize: 11,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  decayLabel: {
    color: Colors.cooldown.red,
    fontSize: 11,
    fontWeight: '600',
  },
});
