import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useIsLandscape } from '../hooks/use-wide-layout';
import { Colors } from '../utils/colors';
import { CornerDot } from './corner-dot';
import { Text } from './text';

export interface IconTab<T extends string> {
  id: T;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
}

interface IconTabsProps<T extends string> {
  tabs: readonly IconTab<T>[];
  active: T;
  onChange: (tab: T) => void;
  /** A tab with something new: a red dot on its icon, and what it means for screen readers. */
  dot?: { id: T; label: string };
  /** The line under the closed tabs: a shade that shows on the screen behind them. */
  lineColor?: string;
}

/**
 * Equal-width tabs with the icon over the name; the open one is white and underlined. In landscape each tab is only
 * as wide as its icon and name, side by side from the left.
 */
export function IconTabs<T extends string>({
  tabs,
  active,
  onChange,
  dot,
  lineColor = Colors.bg.card,
}: IconTabsProps<T>) {
  const landscape = useIsLandscape();
  return (
    <View style={[styles.row, landscape && [styles.fitRow, { borderBottomColor: lineColor }]]}>
      {tabs.map(({ id, label, icon }) => {
        const on = id === active;
        const dotted = dot?.id === id;
        return (
          <Pressable
            key={id}
            onPress={() => onChange(id)}
            style={({ pressed }) => [
              styles.tab,
              landscape ? styles.fitTab : styles.fillTab,
              { borderBottomColor: on ? Colors.text.primary : landscape ? 'transparent' : lineColor },
              pressed && styles.pressed,
            ]}
            accessibilityRole="tab"
            accessibilityLabel={dotted ? `${label}, ${dot.label}` : label}
            accessibilityState={{ selected: on }}
          >
            <View>
              <Ionicons
                name={icon}
                size={20}
                color={on ? Colors.text.primary : Colors.text.muted}
              />
              {dotted && <CornerDot style={styles.dot} />}
            </View>
            <Text
              style={[styles.label, landscape && styles.fitLabel, on && styles.labelOn]}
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
  fitRow: { paddingHorizontal: 16, borderBottomWidth: 1 },
  tab: { alignItems: 'center', gap: 3, paddingTop: 8, paddingBottom: 7, borderBottomWidth: 3 },
  fillTab: { flex: 1 },
  fitTab: { flexDirection: 'row', gap: 8, paddingHorizontal: 20 },
  fitLabel: { fontSize: 14 },
  pressed: { opacity: 0.7 },
  dot: { top: -2, right: -6 },
  label: { color: Colors.text.muted, fontSize: 12, fontWeight: '600' },
  labelOn: { color: Colors.text.primary },
});
