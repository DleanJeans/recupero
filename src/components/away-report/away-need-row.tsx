import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { type AwayNeedItem, getNeedRowFrame } from '../../utils/away-report-utils';
import { Colors } from '../../utils/colors';
import { getNeedLevelTone, NEED_INFO } from '../../utils/need-utils';
import { AppIcon } from '../app-icon';
import { NEED_TONE_COLORS } from '../needs/need-bar-row';
import { Text } from '../text';

interface AwayNeedRowProps {
  item: AwayNeedItem;
  /** Seconds since this row started animating; negative = not started (hidden). */
  t: number;
  popSeconds: number;
  barSeconds: number;
  onPress: () => void;
}

/** A need that dropped: pops in, drains from its old level; the % pops red when it crosses the craving line. */
export const AwayNeedRow = React.memo(function AwayNeedRow({
  item,
  t,
  popSeconds,
  barSeconds,
  onPress,
}: AwayNeedRowProps) {
  const info = NEED_INFO[item.needId];
  const frame = getNeedRowFrame(item, t, popSeconds, barSeconds);
  const color = NEED_TONE_COLORS[getNeedLevelTone(frame.level, item.cravingLine)];
  const lost = Math.round(item.from - frame.level);
  const fill = Math.max(2, frame.level);
  const craving = frame.level < item.cravingLine;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${info?.label ?? item.needId} down to ${Math.round(item.to)}%`}
      style={[styles.row, { opacity: frame.opacity, transform: [{ scale: frame.scale }] }]}
    >
      <View style={styles.icon}>
        <AppIcon
          value={info?.emoji ?? ''}
          size={16}
          fallback="•"
        />
      </View>
      <Text
        style={styles.label}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {info?.label ?? item.needId}
      </Text>
      <View style={styles.track}>
        {lost > 0 && (
          <View style={[styles.ghost, { left: `${fill}%`, width: `${item.from - fill}%`, backgroundColor: color }]} />
        )}
        <View style={[styles.fill, { width: `${fill}%`, backgroundColor: color }]} />
        <View
          style={[
            styles.tick,
            { left: `${item.cravingLine}%` },
            craving && { backgroundColor: Colors.type.undesirable },
          ]}
        />
      </View>
      <Text
        style={[styles.pct, { color, transform: [{ scale: frame.percentScale }] }]}
        numberOfLines={1}
      >
        {Math.round(frame.level)}%
      </Text>
      <Text
        style={[styles.delta, lost <= 0 && styles.hidden]}
        numberOfLines={1}
      >
        −{Math.max(0, lost)}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    height: 40,
    marginBottom: 4,
    backgroundColor: Colors.bg.input,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
  },
  icon: { width: 22, alignItems: 'center' },
  label: { color: Colors.text.primary, fontSize: 14, fontWeight: '600', width: 88 },
  track: { flex: 1, height: 10, borderRadius: 5, backgroundColor: '#333', overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: 5 },
  ghost: { position: 'absolute', top: 0, bottom: 0, opacity: 0.32, borderRadius: 5 },
  tick: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: 'rgba(255,255,255,0.35)' },
  pct: { fontSize: 13, fontWeight: '800', minWidth: 38, textAlign: 'right', flexShrink: 0 },
  delta: {
    color: Colors.type.undesirable,
    fontSize: 12,
    fontWeight: '700',
    minWidth: 32,
    textAlign: 'right',
    flexShrink: 0,
  },
  hidden: { opacity: 0 },
});
