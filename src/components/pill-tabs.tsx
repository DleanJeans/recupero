import React from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { Colors } from '../utils/colors';
import { Text } from './text';

interface PillTabsProps {
  options: readonly { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  /** Shown after the last pill, e.g. a "+" button. */
  trailing?: React.ReactNode;
}

/** A row of large pills that scrolls sideways; the picked one is white. */
export function PillTabs({ options, value, onChange, trailing }: PillTabsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {options.map(option => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            style={({ pressed }) => [styles.pill, selected && styles.selected, pressed && styles.pressed]}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
          >
            <Text
              style={[styles.label, selected && styles.labelSelected]}
              numberOfLines={1}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
      {trailing}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 0 },
  content: { gap: 8, paddingHorizontal: 16, paddingBottom: 12 },
  pill: {
    height: 44,
    paddingHorizontal: 15,
    borderRadius: 22,
    justifyContent: 'center',
    backgroundColor: Colors.bg.card,
  },
  selected: { backgroundColor: Colors.text.primary },
  pressed: { opacity: 0.7 },
  label: { color: Colors.text.light, fontSize: 14, fontWeight: '600' },
  labelSelected: { color: Colors.bg.black },
});
