import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import { partTint } from '../../../utils/part-styles';

interface CheckInTileProps {
  label: string;
  color: string;
  width: number;
  selected?: boolean;
  onPress: () => void;
  /** The icon. */
  children: React.ReactNode;
}

/** One of the faces to tap in the check-in. */
export function CheckInTile({ label, color, width, selected = false, onPress, children }: CheckInTileProps) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.tile,
        { width },
        selected && { borderColor: color, backgroundColor: partTint(color, 0.18) },
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
    >
      <View style={styles.icon}>{children}</View>
      <Text
        style={styles.label}
        numberOfLines={2}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    height: 104,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: Colors.bg.card,
    backgroundColor: Colors.bg.card,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 4,
  },
  pressed: { opacity: 0.7 },
  icon: { height: 40, justifyContent: 'center' },
  label: { color: Colors.text.primary, fontSize: 13.5, lineHeight: 17, fontWeight: '500', textAlign: 'center' },
});
