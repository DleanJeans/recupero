import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import type { SidebarScreen } from '../../data/sidebar-screens';
import { useSidebarValue } from '../../hooks/use-sidebar-value';
import { Colors } from '../../utils/colors';
import { Badge } from '../badge';
import { Text } from '../text';
import { SidebarIcon } from './sidebar-icon';

interface SideNavItemProps {
  /** Screen id for its live value; leave out for the sidebar's own buttons. */
  id?: string;
  icon: SidebarScreen['icon'];
  label: string;
  active?: boolean;
  /** False on the icon-only rail. */
  labels: boolean;
  live?: boolean;
  onPress: () => void;
}

/** A row of the wide sidebar: icon, name and live value. `id` and `live` must be in its key (see useSidebarValue). */
export function SideNavItem({ id = '', icon, label, active = false, labels, live = false, onPress }: SideNavItemProps) {
  const value = useSidebarValue(id, live);
  return (
    <Pressable
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.item,
        !labels && styles.itemRail,
        hovered && !active && styles.hover,
        active && styles.active,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={value?.redDot ? `${label}, new app build` : value?.text ? `${label}, ${value.text}` : label}
      // Hover tooltip on the web for the icon-only rail
      {...(!labels ? { title: value?.text ? `${label} · ${value.text}` : label } : null)}
    >
      <SidebarIcon
        icon={icon}
        active={active}
        size={20}
        color={active ? Colors.text.primary : value?.railText ? Colors.type.desirable : Colors.text.muted}
        value={labels && !value?.redDot ? undefined : value}
      />
      {labels && (
        <Text
          style={[styles.label, active && styles.labelActive]}
          numberOfLines={1}
        >
          {label}
        </Text>
      )}
      {labels && value?.badge ? (
        <Badge count={value.badge} />
      ) : labels && value?.text != null ? (
        <Text
          style={[styles.value, value.color != null && { color: value.color }]}
          numberOfLines={1}
        >
          {value.text}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 36, paddingHorizontal: 8, borderRadius: 10 },
  itemRail: { justifyContent: 'center', height: 40, paddingHorizontal: 0 },
  hover: { backgroundColor: Colors.bg.card },
  active: { backgroundColor: Colors.bg.input },
  pressed: { opacity: 0.72 },
  label: { flexGrow: 1, flexShrink: 0, color: Colors.text.muted, fontSize: 14, fontWeight: '600' },
  labelActive: { color: Colors.text.primary },
  value: { flexShrink: 1, color: Colors.text.muted, fontSize: 12, fontVariant: ['tabular-nums'] },
});
