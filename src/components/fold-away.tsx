import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

interface FoldAwayProps {
  folded: boolean;
  children: React.ReactNode;
}

const DURATION = 200;

/** Slides its content shut (height and fade) while `folded`, e.g. header rows that hide while the list scrolls down. */
export function FoldAway({ folded, children }: FoldAwayProps) {
  const [contentHeight, setContentHeight] = useState(0);
  const progress = useSharedValue(folded ? 0 : 1);

  useEffect(() => {
    progress.value = withTiming(folded ? 0 : 1, { duration: DURATION });
  }, [folded, progress]);

  const style = useAnimatedStyle(() => ({
    height: contentHeight > 0 ? contentHeight * progress.value : undefined,
    opacity: progress.value,
  }));

  return (
    <Animated.View
      style={[styles.clip, style]}
      pointerEvents={folded ? 'none' : 'auto'}
    >
      <View
        style={styles.content}
        onLayout={event => setContentHeight(event.nativeEvent.layout.height)}
      >
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
  },
  content: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
});
