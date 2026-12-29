import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { SidebarScreen } from '../../data/sidebar-screens';
import type { SidebarValue } from '../../hooks/use-sidebar-value';
import { Colors } from '../../utils/colors';
import { Badge } from '../badge';
import { CornerDot } from '../corner-dot';

interface SidebarIconProps {
  icon: SidebarScreen['icon'];
  active?: boolean;
  size: number;
  color: string;
  /** Its count or dot sits on the icon's corner. */
  value?: SidebarValue;
}

/** A screen's icon: filled while it is open, with its red count, red dot or yellow dot. */
export function SidebarIcon({ icon, active = false, size, color, value }: SidebarIconProps) {
  return (
    <View style={styles.wrap}>
      <Ionicons
        name={active ? icon : (`${icon}-outline` as SidebarScreen['icon'])}
        size={size}
        color={color}
      />
      {value?.badge ? (
        <Badge
          count={value.badge}
          style={styles.badge}
        />
      ) : value?.redDot ? (
        <CornerDot style={styles.redDot} />
      ) : value?.dot ? (
        <View style={styles.dot} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: 28, height: 24, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -5, right: -7 },
  redDot: { top: -1, right: 0 },
  dot: {
    position: 'absolute',
    top: -1,
    right: 0,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.type.neutral,
  },
});
