import React from 'react';
import { StyleSheet, View } from 'react-native';
import { PART_ROLES } from '../../data/parts-guide';
import type { PartRole } from '../../types/part';
import { AppIcon } from '../app-icon';

interface PartAvatarProps {
  icon: string;
  role: PartRole;
  size: number;
  /** Fill inside the ring. */
  fill?: string;
}

/** A part's icon in a ring of its kind's colour; dashed for an exile. */
export function PartAvatar({ icon, role, size, fill = '#1b1b1b' }: PartAvatarProps) {
  return (
    <View
      style={[
        styles.ring,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: PART_ROLES[role].color,
          borderStyle: role === 'exile' ? 'dashed' : 'solid',
          backgroundColor: fill,
        },
      ]}
    >
      <AppIcon
        value={icon}
        size={Math.round(size * 0.47)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { borderWidth: 3, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
