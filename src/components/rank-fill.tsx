import type { ComponentProps } from 'react';
import { StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { getRankColor, isTopRank } from '../utils/rank-utils';
import { GoldShimmer } from './gold-shimmer';

interface RankFillProps {
  level: number;
  /** Width/animated style of the fill, e.g. { width: '40%' }. */
  style: ComponentProps<typeof Animated.View>['style'];
  motionEnabled?: boolean;
}

/** Progress bar fill in the rank's color; gold shimmer at SSS+. */
export function RankFill({ level, style, motionEnabled = true }: RankFillProps) {
  const top = isTopRank(level);
  return (
    <Animated.View style={[styles.fill, { backgroundColor: getRankColor(level) }, style]}>
      {top && <GoldShimmer animated={motionEnabled} />}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: {
    height: '100%',
    borderRadius: 2,
    overflow: 'hidden',
  },
});
