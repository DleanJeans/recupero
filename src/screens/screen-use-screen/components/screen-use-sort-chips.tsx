import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import type { ScreenUseSort } from '../../../utils/screen-use-utils';

const SORTS: readonly { value: ScreenUseSort; label: string }[] = [
  { value: 'last', label: 'Longest ago' },
  { value: 'opens', label: 'Fewest opens' },
  { value: 'time', label: 'Least time' },
];

interface ScreenUseSortChipsProps {
  sort: ScreenUseSort;
  flipped: boolean;
  onPress: (sort: ScreenUseSort) => void;
}

/** What to sort by; tapping the picked one again flips the order. */
export function ScreenUseSortChips({ sort, flipped, onPress }: ScreenUseSortChipsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.content}
    >
      {SORTS.map(option => {
        const selected = option.value === sort;
        return (
          <Pressable
            key={option.value}
            style={[styles.chip, selected && styles.selected]}
            onPress={() => onPress(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
          >
            <Text
              style={[styles.label, selected && styles.labelSelected]}
              numberOfLines={1}
            >
              {option.label}
            </Text>
            {selected && (
              <Ionicons
                name={flipped ? 'arrow-down' : 'arrow-up'}
                size={13}
                color={Colors.bg.black}
              />
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 0 },
  content: { gap: 6, paddingHorizontal: 16, paddingBottom: 10 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: Colors.border.default,
    backgroundColor: Colors.bg.card,
  },
  selected: { backgroundColor: Colors.energy, borderColor: Colors.energy },
  label: { color: Colors.text.secondary, fontSize: 13, fontWeight: '600' },
  labelSelected: { color: Colors.bg.black },
});
