import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { SETTINGS_TABS } from '../../../data/settings-tabs';
import type { SettingsTab } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';

interface SettingsTabsProps {
  active: SettingsTab;
  onChange: (tab: SettingsTab) => void;
}

/** Equal-width tabs with the icon over the name; the open one is white and underlined. */
export function SettingsTabs({ active, onChange }: SettingsTabsProps) {
  return (
    <View style={styles.row}>
      {SETTINGS_TABS.map(({ id, label, icon }) => {
        const on = id === active;
        return (
          <Pressable
            key={id}
            onPress={() => onChange(id)}
            style={({ pressed }) => [styles.tab, on && styles.tabOn, pressed && styles.pressed]}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: on }}
          >
            <Ionicons
              name={icon}
              size={20}
              color={on ? Colors.text.primary : Colors.text.muted}
            />
            <Text
              style={[styles.label, on && styles.labelOn]}
              numberOfLines={1}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingTop: 8,
    paddingBottom: 7,
    borderBottomWidth: 3,
    borderBottomColor: Colors.bg.card,
  },
  tabOn: { borderBottomColor: Colors.text.primary },
  pressed: { opacity: 0.7 },
  label: { color: Colors.text.muted, fontSize: 12, fontWeight: '600' },
  labelOn: { color: Colors.text.primary },
});
