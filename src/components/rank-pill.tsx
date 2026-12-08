import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { getRank, getRankAccessibilityLabel, getRankColor, isTopRank, RANK_GOLD_TEXT } from '../utils/rank-utils';
import { GoldShimmer } from './gold-shimmer';
import { Text } from './text';

type RankPillSize = 'sm' | 'md' | 'lg';

interface RankPillProps {
  level: number;
  size?: RankPillSize;
  /** Off stops the SSS+ shine. */
  motionEnabled?: boolean;
  /** Extra container style, e.g. { alignSelf: 'center' } to center it in a row. */
  style?: StyleProp<ViewStyle>;
}

/** Rank letter (F … SSS+) on a soft tint of its color; SSS+ is a shining gold pill. */
export function RankPill({ level, size = 'sm', motionEnabled = true, style }: RankPillProps) {
  const rank = getRank(level);
  const color = getRankColor(level);
  const top = isTopRank(level);

  return (
    <View
      style={[styles.pill, sizeStyles[size].pill, top ? styles.topPill : { backgroundColor: `${color}29` }, style]}
      accessibilityLabel={getRankAccessibilityLabel(level)}
    >
      {top && <GoldShimmer animated={motionEnabled} />}
      <Text
        style={[styles.text, sizeStyles[size].text, { color: top ? RANK_GOLD_TEXT : color }]}
        numberOfLines={1}
      >
        {rank}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  topPill: {
    backgroundColor: '#f59e0b',
  },
  text: {
    fontWeight: '800',
    includeFontPadding: false,
  },
});

const sizeStyles = {
  sm: StyleSheet.create({
    pill: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 5, minWidth: 18 },
    text: { fontSize: 10, lineHeight: 13 },
  }),
  md: StyleSheet.create({
    pill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, minWidth: 22 },
    text: { fontSize: 12, lineHeight: 15 },
  }),
  lg: StyleSheet.create({
    pill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8, minWidth: 32 },
    text: { fontSize: 16, lineHeight: 20 },
  }),
};
