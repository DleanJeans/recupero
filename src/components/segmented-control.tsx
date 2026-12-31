import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Colors } from '../utils/colors';
import { Text } from './text';

interface SegmentedControlProps<T extends string | number> {
  options: readonly { id: T; label: string; icon?: keyof typeof MaterialCommunityIcons.glyphMap }[];
  value: T;
  onChange: (value: T) => void;
  small?: boolean;
}

/** A row of equal buttons where one is on, e.g. Food | Meals. */
export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  small,
}: SegmentedControlProps<T>) {
  return (
    <View style={styles.bar}>
      {options.map(option => {
        const on = option.id === value;
        return (
          <Pressable
            key={option.id}
            style={[styles.item, small && styles.small, on && styles.on]}
            onPress={() => onChange(option.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
          >
            {option.icon ? (
              <MaterialCommunityIcons
                name={option.icon}
                size={17}
                color={on ? Colors.text.primary : Colors.text.muted}
              />
            ) : null}
            <Text
              style={[styles.label, on && styles.labelOn]}
              numberOfLines={1}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: Colors.bg.darker,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    padding: 3,
  },
  item: {
    flex: 1,
    height: 36,
    borderRadius: 9,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  small: { height: 32 },
  on: { backgroundColor: Colors.bg.elevated },
  label: { color: Colors.text.muted, fontSize: 14, fontWeight: '600' },
  labelOn: { color: Colors.text.primary },
});
