import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';

interface LineRevealProps {
  /** Share of the width drawn so far, from the left (0 to 1). */
  reveal: SharedValue<number>;
  width: number;
  children: React.ReactNode;
}

/**
 * Shows its content up to `reveal`, like lines being drawn from left to right. Only two views move (a window sliding
 * right and its content sliding back by as much), so a year of lines plays as smoothly as a week.
 */
export function LineReveal({ reveal, width, children }: LineRevealProps) {
  const windowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: (reveal.value - 1) * width }] }));
  const contentStyle = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - reveal.value) * width }] }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.window, windowStyle]}>
      <Animated.View style={[StyleSheet.absoluteFill, contentStyle]}>
        {/* One fixed child, so a frame of the animation never has to look through all the lines. */}
        <View
          collapsable={false}
          style={StyleSheet.absoluteFill}
        >
          {children}
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  window: { overflow: 'hidden' },
});
