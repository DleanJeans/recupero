import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { SidebarScreen } from '../../data/sidebar-screens';
import { useSidebarValue } from '../../hooks/use-sidebar-value';
import { Colors } from '../../utils/colors';
import { Text } from '../text';
import { SidebarIcon } from './sidebar-icon';

interface SidebarTileProps {
  screen: SidebarScreen;
  active: boolean;
  live: boolean;
  onPress: () => void;
}

/** One screen in All screens: icon, name and its live value. `screen.id` and `live` must be in its key. */
export function SidebarTile({ screen, active, live, onPress }: SidebarTileProps) {
  const value = useSidebarValue(screen.id, live);
  return (
    <Pressable
      style={({ pressed }) => [styles.tile, active && styles.active, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={value?.text ? `${screen.label}, ${value.text}` : screen.label}
    >
      <SidebarIcon
        icon={screen.icon}
        active={active}
        size={21}
        color={active ? Colors.text.primary : Colors.text.secondary}
      />
      <View style={styles.text}>
        <Text
          style={styles.name}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
        >
          {screen.label}
        </Text>
        {value?.text != null && (
          <Text
            style={[styles.value, value.color != null && { color: value.color }]}
            numberOfLines={1}
          >
            {value.text}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexBasis: '45%',
    flexGrow: 1,
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 9,
    borderRadius: 12,
    backgroundColor: Colors.bg.input,
  },
  active: { backgroundColor: Colors.border.dim },
  pressed: { opacity: 0.7 },
  text: { flex: 1, minWidth: 0 },
  name: { color: Colors.text.primary, fontSize: 13.5, fontWeight: '600' },
  value: { color: Colors.text.muted, fontSize: 11.5, fontVariant: ['tabular-nums'] },
});
