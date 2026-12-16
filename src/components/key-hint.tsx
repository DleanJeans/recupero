import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../utils/colors';
import { Text } from './text';

interface KeyHintProps {
  /** e.g. "Ctrl ↵" */
  label: string;
  /** Hint on a light button (true) or a dark one. */
  onLight?: boolean;
}

/** Small keyboard-shortcut chip shown on web buttons while hovered or while Ctrl is held. */
export function KeyHint({ label, onLight }: KeyHintProps) {
  return (
    <View style={[styles.chip, onLight ? styles.onLight : styles.onDark]}>
      <Text
        style={[styles.text, { color: onLight ? Colors.bg.black : Colors.text.primary }]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2, flexShrink: 0 },
  onLight: { backgroundColor: 'rgba(0,0,0,0.12)' },
  onDark: { backgroundColor: 'rgba(255,255,255,0.12)' },
  text: { fontSize: 11, fontWeight: '600', opacity: 0.8 },
});
