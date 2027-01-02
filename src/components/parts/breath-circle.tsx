import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { SELF_COLOR } from '../../data/parts-guide';
import { useReduceMotion } from '../../hooks/use-reduce-motion';
import { Colors } from '../../utils/colors';
import { Text } from '../text';

const BREATH_MS = 4000;

interface BreathCircleProps {
  size: number;
}

/** A circle that grows and shrinks slowly, to breathe along with. Stands still with Reduce motion. */
export function BreathCircle({ size }: BreathCircleProps) {
  const reduceMotion = useReduceMotion();
  const breath = useRef(new Animated.Value(0.8)).current;
  useEffect(() => {
    if (reduceMotion) {
      breath.setValue(1);
      return;
    }
    const to = (toValue: number) =>
      Animated.timing(breath, {
        toValue,
        duration: BREATH_MS,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      });
    const loop = Animated.loop(Animated.sequence([to(1.5), to(0.8)]));
    loop.start();
    return () => loop.stop();
  }, [breath, reduceMotion]);
  const inner = size * 0.6;
  return (
    <View style={[styles.outer, { width: size, height: size, borderRadius: size / 2 }]}>
      <Animated.View
        style={[styles.inner, { width: inner, height: inner, borderRadius: inner / 2, transform: [{ scale: breath }] }]}
      >
        <Text style={styles.text}>Breathe</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center', backgroundColor: '#32281a' },
  inner: { alignItems: 'center', justifyContent: 'center', backgroundColor: SELF_COLOR },
  text: { color: Colors.bg.dark, fontSize: 17, fontWeight: '700' },
});
