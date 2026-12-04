import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Category } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { AppIcon } from '../../app-icon';
import { Text } from '../../text';

interface SharedCategoriesRowProps {
  /** Every category except the one being edited. */
  categories: Category[];
  selectedIds: string[];
  onToggle: (categoryId: string) => void;
}

/** Chips to also keep a metadata field in other categories (e.g. Spending in Food and Fun). */
export function SharedCategoriesRow({ categories, selectedIds, onToggle }: SharedCategoriesRowProps) {
  if (categories.length === 0) return null;

  return (
    <View style={styles.group}>
      <Text style={styles.label}>Also in</Text>
      <View style={styles.chips}>
        {categories.map(category => {
          const active = selectedIds.includes(category.id);
          return (
            <Pressable
              key={category.id}
              onPress={() => onToggle(category.id)}
              style={[styles.chip, active && styles.chipActive]}
              accessibilityRole="button"
              accessibilityLabel={`${active ? 'Stop sharing with' : 'Share with'} ${category.name}`}
              accessibilityState={{ selected: active }}
            >
              <AppIcon
                value={category.emoji}
                style={styles.emoji}
              />
              <Text
                style={[styles.chipText, active && styles.chipTextActive]}
                numberOfLines={1}
              >
                {category.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: 5,
  },
  label: {
    color: Colors.text.muted,
    fontSize: 11,
    fontWeight: '600',
    paddingLeft: 4,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: '100%',
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: Colors.border.default,
    backgroundColor: Colors.bg.primary,
  },
  chipActive: {
    borderColor: Colors.type.desirable,
  },
  emoji: {
    fontSize: 14,
  },
  chipText: {
    flexShrink: 1,
    color: Colors.text.light,
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextActive: {
    color: Colors.type.desirable,
  },
});
