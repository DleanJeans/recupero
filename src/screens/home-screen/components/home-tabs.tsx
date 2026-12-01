import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import type { HomeTab } from '../../../store/screen-ui-store';
import { Colors } from '../../../utils/colors';

const TABS: Array<{ tab: HomeTab; label: string }> = [
  { tab: 'behaviors', label: 'Behaviors' },
  { tab: 'timeline', label: 'Timeline' },
];

interface HomeTabsProps {
  active: HomeTab;
  onChange: (tab: HomeTab) => void;
}

/** Behaviors · Timeline pills under the Routines header. */
export function HomeTabs({ active, onChange }: HomeTabsProps) {
  return (
    <View style={styles.row}>
      {TABS.map(({ tab, label }) => {
        const on = tab === active;
        return (
          <Pressable
            key={tab}
            onPress={() => onChange(tab)}
            style={[styles.tab, on && styles.tabOn]}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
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
  row: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 12,
  },
  tab: {
    backgroundColor: Colors.bg.card,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 7,
  },
  tabOn: {
    backgroundColor: Colors.text.primary,
  },
  label: {
    color: Colors.text.light,
    fontSize: 14,
    fontWeight: '600',
  },
  labelOn: {
    color: Colors.bg.black,
  },
});
