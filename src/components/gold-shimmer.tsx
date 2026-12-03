import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { RANK_GOLD_GRADIENT } from '../utils/rank-utils';

const SHIMMER_MS = 2500;

interface GoldShimmerProps {
  /** Off draws the gold gradient without the moving shine. */
  animated?: boolean;
}

/** Gold gradient that fills its parent and slowly slides a shine across it (the SSS+ rank). */
export function GoldShimmer({ animated = true }: GoldShimmerProps) {
  const offset = useSharedValue(0);

  useEffect(() => {
    if (!animated) {
      offset.value = 0;
      return;
    }
    offset.value = withRepeat(withTiming(1, { duration: SHIMMER_MS, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(offset);
  }, [animated, offset]);

  // The gradient is twice as wide as the parent and repeats its first stop at the end,
  // so sliding it left by half its width loops without a jump.
  const slideStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: `${-50 * offset.value}%` }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.slide, slideStyle]}
    >
      <LinearGradient
        colors={[...RANK_GOLD_GRADIENT, ...RANK_GOLD_GRADIENT.slice(1)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0.3 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  slide: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: '200%',
  },
});
