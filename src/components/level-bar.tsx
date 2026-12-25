import React from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { Colors } from '../utils/colors';

interface LevelBarProps {
  /** 0 to 1 */
  ratio: number;
  color: string;
  /** Tick on the bar, 0 to 1, e.g. where it counts as low. */
  tick?: number;
  style?: StyleProp<ViewStyle>;
}

/** A plain rounded bar with an optional tick. */
export function LevelBar({ ratio, color, tick, style }: LevelBarProps) {
  // Anything above zero stays visible
  const percent = ratio > 0 ? Math.max(2, Math.min(100, ratio * 100)) : 0;
  return (
    <View style={[styles.track, style]}>
      <View style={[styles.fill, { width: `${percent}%`, backgroundColor: color }]} />
      {tick != null && tick > 0 && tick < 1 && <View style={[styles.tick, { left: `${tick * 100}%` }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 10, borderRadius: 5, backgroundColor: Colors.bg.input, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 5 },
  tick: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: 'rgba(255,255,255,0.35)' },
});
