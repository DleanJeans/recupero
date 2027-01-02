import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../utils/colors';
import { Text } from './text';

/** Floats over a screen previewed from Screen use: says it isn't counted, and goes back. */
export function ScreenPreviewPill({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[styles.wrap, { bottom: 16 + insets.bottom }]}
      pointerEvents="box-none"
    >
      <Pressable
        style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="Back to Screen use"
      >
        <Ionicons
          name="chevron-back"
          size={18}
          color={Colors.bg.black}
        />
        <Text
          style={styles.label}
          numberOfLines={1}
        >
          Preview, not counted
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingLeft: 12,
    paddingRight: 16,
    borderRadius: 20,
    backgroundColor: Colors.energy,
    elevation: 6,
  },
  pressed: { opacity: 0.8 },
  label: { color: Colors.bg.black, fontSize: 13, fontWeight: '700' },
});
