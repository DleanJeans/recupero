import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import type { SidebarScreen } from '../../data/sidebar-screens';
import { useSidebarValue } from '../../hooks/use-sidebar-value';
import { Colors } from '../../utils/colors';
import { Text } from '../text';
import { SidebarIcon } from './sidebar-icon';

const LONG_PRESS_MS = 500;

interface PhoneRailItemProps {
  id: string;
  icon: SidebarScreen['icon'];
  label: string;
  /** Read out instead of the short name. */
  name?: string;
  active?: boolean;
  showName: boolean;
  live: boolean;
  onPress: () => void;
  onLongPress: () => void;
}

/** One icon on the phone rail. `id` and `live` must be in its key (see useSidebarValue). */
export function PhoneRailItem({
  id,
  icon,
  label,
  name = label,
  active = false,
  showName,
  live,
  onPress,
  onLongPress,
}: PhoneRailItemProps) {
  const value = useSidebarValue(id, live);
  const running = value?.railText != null;
  const color = running ? Colors.type.desirable : active ? Colors.text.primary : Colors.text.muted;
  return (
    <Pressable
      style={({ pressed }) => [
        styles.item,
        !showName && styles.itemSmall,
        active && styles.active,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={LONG_PRESS_MS}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={
        value?.redDot
          ? `${name}, new app build`
          : value?.badge
            ? `${name}, ${value.badge} left`
            : running
              ? `${name}, running`
              : name
      }
      accessibilityHint="Hold to customize the sidebar"
    >
      <SidebarIcon
        icon={icon}
        active={active}
        size={showName ? 22 : 24}
        color={color}
        value={value}
      />
      {showName && (
        <Text
          style={[styles.label, { color }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          maxFontSizeMultiplier={1.1}
        >
          {value?.railText ?? label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: {
    width: 52,
    height: 51,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  itemSmall: { width: 44, height: 46 },
  active: { backgroundColor: Colors.bg.elevated },
  pressed: { opacity: 0.7 },
  label: { fontSize: 10.5, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
