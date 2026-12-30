import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import type { SocialTab } from '../../../store/screen-ui-store';
import { Colors } from '../../../utils/colors';

const TABS: Array<{ tab: SocialTab; label: string }> = [
  { tab: 'people', label: 'People' },
  { tab: 'map', label: 'Map' },
];

interface SocialTabsProps {
  active: SocialTab;
  onChange: (tab: SocialTab) => void;
}

/** People · Map as big title-style tabs in the Social header, like Routines' Behaviors · Timeline. */
export function SocialTabs({ active, onChange }: SocialTabsProps) {
  return (
    <View style={styles.row}>
      {TABS.map(({ tab, label }) => {
        const on = tab === active;
        return (
          <Pressable
            key={tab}
            onPress={() => onChange(tab)}
            hitSlop={8}
            style={[styles.tab, on && styles.tabOn]}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
            <Text
              style={[styles.label, on && styles.labelOn]}
              numberOfLines={1}
              adjustsFontSizeToFit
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  tab: { flexShrink: 1, paddingVertical: 4, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: Colors.text.primary },
  label: { color: Colors.text.dim, fontSize: 22, fontWeight: 'bold', letterSpacing: -0.4 },
  labelOn: { color: Colors.text.primary },
});
