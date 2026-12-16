import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { Colors } from '../utils/colors';
import { Text } from './text';

/** Gap between the button label and the hint; the hint's margin animates so a hidden hint takes no room. */
const HINT_GAP = 8;
const ANIMATION_MS = 160;

interface KeyHintProps {
  /** e.g. "Ctrl ↵" */
  label: string;
  /** Hint on a light button (true) or a dark one. */
  onLight?: boolean;
  /** Slides open (button grows) when true, closes when false. */
  visible: boolean;
}

/**
 * Small keyboard-shortcut chip for web buttons. Always mounted; its width, margin and opacity animate so the
 * button smoothly grows while hovered or while Ctrl is held. Place it as the last child of a row with `gap: 8`.
 */
export function KeyHint({ label, onLight, visible }: KeyHintProps) {
  const progress = useRef(new Animated.Value(0)).current;
  const [chipWidth, setChipWidth] = useState(0);

  useEffect(() => {
    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: ANIMATION_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [visible, progress]);

  const onLayout = (e: LayoutChangeEvent) => setChipWidth(Math.ceil(e.nativeEvent.layout.width));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.clip,
        {
          width: progress.interpolate({ inputRange: [0, 1], outputRange: [0, chipWidth] }),
          marginLeft: progress.interpolate({ inputRange: [0, 1], outputRange: [-HINT_GAP, 0] }),
          opacity: progress,
        },
      ]}
    >
      <View
        onLayout={onLayout}
        style={[styles.chip, onLight ? styles.onLight : styles.onDark]}
      >
        <Text
          style={[styles.text, { color: onLight ? Colors.bg.black : Colors.text.primary }]}
          numberOfLines={1}
        >
          {label}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden', flexShrink: 0 },
  chip: { alignSelf: 'flex-start', borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2, flexShrink: 0 },
  onLight: { backgroundColor: 'rgba(0,0,0,0.12)' },
  onDark: { backgroundColor: 'rgba(255,255,255,0.12)' },
  text: { fontSize: 11, fontWeight: '600', opacity: 0.8 },
});
