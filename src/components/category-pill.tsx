import React from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { Pressable, StyleSheet } from 'react-native';
import { Colors } from '../utils/colors';
import { AppIcon } from './app-icon';
import { Text } from './text';

const CATEGORY_CHIP_HEIGHT = 32;

interface CategoryPillProps {
  icon?: string;
  iconOnly?: boolean;
  label: string;
  count: number;
  active: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  onLayout?: (event: LayoutChangeEvent) => void;
  /** Dashed border, for the Archived chip. */
  dashed?: boolean;
}

export function CategoryPill({
  icon,
  iconOnly = false,
  label,
  count,
  active,
  onPress,
  onLongPress,
  onLayout,
  dashed = false,
}: CategoryPillProps) {
  return (
    <Pressable
      accessibilityLabel={`${label}, ${count} behaviors`}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onLongPress={onLongPress}
      onLayout={onLayout}
      onPress={onPress}
      style={({ pressed }) => [
        categoryPillStyles.chip,
        dashed && categoryPillStyles.chipDashed,
        active && categoryPillStyles.chipActive,
        pressed && categoryPillStyles.chipPressed,
      ]}
    >
      {icon ? (
        <AppIcon
          value={icon}
          style={[categoryPillStyles.icon, !active && categoryPillStyles.iconInactive]}
        />
      ) : (
        iconOnly && (
          <Text
            style={[
              categoryPillStyles.chipLabel,
              active ? categoryPillStyles.chipLabelActive : categoryPillStyles.chipLabelInactive,
            ]}
          >
            {label}
          </Text>
        )
      )}
      {!iconOnly && (
        <Text
          style={[
            categoryPillStyles.chipLabel,
            active ? categoryPillStyles.chipLabelActive : categoryPillStyles.chipLabelInactive,
          ]}
        >
          {label}
        </Text>
      )}
      <Text
        style={[categoryPillStyles.count, active ? categoryPillStyles.countActive : categoryPillStyles.countInactive]}
      >
        {count}
      </Text>
    </Pressable>
  );
}

export const categoryPillStyles = StyleSheet.create({
  chip: {
    height: CATEGORY_CHIP_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    backgroundColor: Colors.bg.card,
    borderColor: Colors.border.default,
    borderRadius: CATEGORY_CHIP_HEIGHT / 2,
    borderWidth: 1,
  },
  chipDashed: {
    borderStyle: 'dashed',
    borderColor: Colors.border.light,
  },
  chipActive: {
    backgroundColor: 'rgba(74, 222, 128, 0.12)',
    borderColor: 'rgba(74, 222, 128, 0.4)',
  },
  chipPressed: {
    opacity: 0.7,
  },
  icon: {
    fontSize: 14,
  },
  iconInactive: {
    opacity: 0.85,
  },
  chipLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  chipLabelActive: {
    color: Colors.type.desirable,
  },
  chipLabelInactive: {
    color: Colors.text.muted,
  },
  count: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  countActive: {
    color: Colors.type.desirable,
  },
  countInactive: {
    color: Colors.text.dim,
  },
});
