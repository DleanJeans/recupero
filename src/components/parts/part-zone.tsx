import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { PART_ROLES } from '../../data/parts-guide';
import type { PartRole } from '../../types/part';
import type { MapRect } from '../../utils/part-map-utils';
import { partZoneFill } from '../../utils/part-styles';
import { mixColors } from '../../utils/project-time-utils';
import { Text } from '../text';

interface PartZoneProps {
  role: PartRole;
  rect: MapRect;
}

/** The area of one kind of part. The exiles' has a dashed wall. */
export function PartZone({ role, rect }: PartZoneProps) {
  const { color } = PART_ROLES[role];
  return (
    <View
      pointerEvents="none"
      style={[
        styles.zone,
        {
          left: rect.x,
          top: rect.y,
          width: rect.width,
          height: rect.height,
          backgroundColor: partZoneFill(color),
          borderStyle: role === 'exile' ? 'dashed' : 'solid',
          borderColor: role === 'exile' ? mixColors(color, '#141414', 0.45) : partZoneFill(color),
        },
      ]}
    />
  );
}

interface PartZoneTitleProps extends PartZoneProps {
  /** Without the line that explains it, where height is short. */
  short: boolean;
}

/** The area's name. Drawn after the lines, so none of them runs through it. */
export function PartZoneTitle({ role, rect, short }: PartZoneTitleProps) {
  const { color, icon, plural, hint } = PART_ROLES[role];
  const backgroundColor = partZoneFill(color);
  return (
    <View
      pointerEvents="none"
      style={[styles.title, { left: rect.x + 14, top: rect.y + 10, maxWidth: rect.width - 20 }]}
    >
      <View style={[styles.name, { backgroundColor }]}>
        <Ionicons
          name={icon}
          size={15}
          color={color}
        />
        <Text
          style={[styles.plural, { color }]}
          numberOfLines={1}
        >
          {plural}
        </Text>
      </View>
      {short ? null : (
        <Text
          style={[styles.hint, { backgroundColor }]}
          numberOfLines={1}
        >
          {hint}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  zone: { position: 'absolute', borderRadius: 24, borderWidth: 2 },
  title: { position: 'absolute', alignItems: 'flex-start' },
  name: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  plural: { fontSize: 15, lineHeight: 19, fontWeight: '700', flexShrink: 1 },
  hint: { color: '#b0b0b0', fontSize: 13, lineHeight: 17 },
});
