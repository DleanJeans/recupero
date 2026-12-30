import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { PlatformIcon } from '../../../components/platform-icon';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import type { LogPlatform } from '../../../utils/log-platform-utils';

interface PlatformTileProps {
  platform: LogPlatform | 'iphone';
  label: string;
  /** Second line: what is counted there, or why it can't be. */
  detail: string;
  selected?: boolean;
  /** Undefined = can't be turned on. */
  onPress?: () => void;
}

/** One place an app's time can come from. Tap to count it or not. */
export function PlatformTile({ platform, label, detail, selected = false, onPress }: PlatformTileProps) {
  const color = !onPress ? Colors.text.faint : selected ? Colors.text.primary : Colors.text.light;
  return (
    <Pressable
      style={({ pressed }) => [
        styles.tile,
        selected && styles.selected,
        !onPress && styles.unavailable,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="checkbox"
      accessibilityLabel={`${label}, ${detail}`}
      accessibilityState={{ checked: selected, disabled: !onPress }}
    >
      <PlatformIcon
        platform={platform}
        size={26}
        color={color}
      />
      <Text
        style={[styles.label, { color }]}
        numberOfLines={1}
      >
        {label}
      </Text>
      <Text
        style={[styles.detail, !onPress && styles.detailUnavailable]}
        numberOfLines={1}
      >
        {detail}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 2,
    paddingTop: 10,
    paddingBottom: 8,
    paddingHorizontal: 3,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: Colors.bg.card,
  },
  selected: {
    borderColor: Colors.text.primary,
  },
  unavailable: {
    borderStyle: 'dashed',
    borderColor: Colors.border.dim,
  },
  pressed: {
    opacity: 0.7,
  },
  label: {
    marginTop: 2,
    fontSize: 13,
  },
  detail: {
    maxWidth: '100%',
    color: Colors.text.light,
    fontSize: 11,
  },
  detailUnavailable: {
    color: Colors.text.faint,
  },
});
