import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { PART_ROLES } from '../../data/parts-guide';
import { useReduceMotion } from '../../hooks/use-reduce-motion';
import type { Part } from '../../types/part';
import type { PartNodeSpot } from '../../utils/part-map-utils';
import { partTint } from '../../utils/part-styles';
import { Text } from '../text';
import { PartAvatar } from './part-avatar';

const GLOW = 6;

interface PartNodeProps {
  part: Part;
  spot: PartNodeSpot;
  /** It showed up today. */
  glowing: boolean;
  selected: boolean;
  /** Grows in: it was just put on the map. */
  pops: boolean;
  onPress: (partId: string) => void;
}

/** One part on the map: its icon in a ring with the name under it. */
export function PartNode({ part, spot, glowing, selected, pops, onPress }: PartNodeProps) {
  const reduceMotion = useReduceMotion();
  const scale = useRef(new Animated.Value(pops ? 0 : 1)).current;
  const { color } = PART_ROLES[part.role];
  const { size, labelWidth } = spot;
  const width = Math.max(labelWidth, size + GLOW * 2);

  useEffect(() => {
    if (!pops) return;
    if (reduceMotion) scale.setValue(1);
    else Animated.spring(scale, { toValue: 1, friction: 5, tension: 70, delay: 250, useNativeDriver: true }).start();
  }, [pops, reduceMotion, scale]);

  return (
    <Pressable
      style={({ pressed }) => [
        styles.node,
        { left: spot.x - width / 2, top: spot.y - size / 2 - GLOW, width },
        pressed && styles.pressed,
      ]}
      onPress={() => onPress(part.id)}
      accessibilityRole="button"
      accessibilityLabel={`${part.name}, ${PART_ROLES[part.role].label}${glowing ? ', here today' : ''}`}
      accessibilityState={{ selected }}
    >
      <Animated.View
        style={[
          styles.glow,
          { borderRadius: size, backgroundColor: glowing ? `${color}55` : 'transparent', transform: [{ scale }] },
        ]}
      >
        <PartAvatar
          icon={part.icon}
          role={part.role}
          size={size}
          fill={selected ? partTint(color, 0.4) : undefined}
        />
      </Animated.View>
      <View style={styles.label}>
        <Text
          style={[styles.name, (size < 46 || labelWidth < 84) && styles.nameSmall]}
          numberOfLines={1}
        >
          {part.name}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  node: { position: 'absolute', alignItems: 'center' },
  pressed: { opacity: 0.6 },
  glow: { padding: GLOW },
  label: {
    maxWidth: '100%',
    marginTop: -GLOW + 2,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: '#171717d9',
  },
  name: { color: '#fff', fontSize: 14, lineHeight: 19, fontWeight: '500', textAlign: 'center' },
  nameSmall: { fontSize: 12, lineHeight: 17 },
});
