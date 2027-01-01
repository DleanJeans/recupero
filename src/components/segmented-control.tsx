import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useIsLandscape } from '../hooks/use-wide-layout';
import { Colors } from '../utils/colors';
import { segmentStyles } from '../utils/segment-styles';
import { Text } from './text';

interface SegmentedControlProps<T extends string | number> {
  options: readonly { id: T; label: string; icon?: keyof typeof MaterialCommunityIcons.glyphMap }[];
  value: T;
  onChange: (value: T) => void;
  small?: boolean;
  /** In landscape, only as wide as its labels instead of the whole row. For rows on a screen, not in a sheet. */
  fit?: boolean;
}

/** A row of equal buttons where one is on, e.g. Food | Meals. */
export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  small,
  fit,
}: SegmentedControlProps<T>) {
  const landscape = useIsLandscape();
  const fitted = fit && landscape;
  return (
    <View style={[styles.bar, fitted && segmentStyles.fitRow]}>
      {options.map(option => {
        const on = option.id === value;
        return (
          <Pressable
            key={option.id}
            style={[
              styles.item,
              fitted ? segmentStyles.fitItem : segmentStyles.fill,
              small && styles.small,
              fitted && small && segmentStyles.fitSmallItem,
              on && styles.on,
            ]}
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
