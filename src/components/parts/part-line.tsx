import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { MapPoint } from '../../utils/part-map-utils';

interface PartLineProps {
  from: MapPoint;
  to: MapPoint;
  color: string;
  opacity: number;
  width?: number;
}

/** A straight line between two points, as a turned bar (the app has no drawing library). */
export function PartLine({ from, to, color, opacity, width = 3 }: PartLineProps) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length < 1) return null;
  return (
    <View
      pointerEvents="none"
      style={[
        styles.line,
        {
          left: (from.x + to.x - length) / 2,
          top: (from.y + to.y - width) / 2,
          width: length,
          height: width,
          borderRadius: width / 2,
          backgroundColor: color,
          opacity,
          transform: [{ rotate: `${(Math.atan2(dy, dx) * 180) / Math.PI}deg` }],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({ line: { position: 'absolute' } });
