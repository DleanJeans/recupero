import { Ionicons } from '@expo/vector-icons';
import React, { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Colors } from '../utils/colors';
import { Text } from './text';

const ACCENT = '#fbbf24';

interface InfoTipProps {
  /** What sits on the row before the ⓘ button (a title, a button). */
  children: ReactNode;
  /** The explanation shown under the row while the tip is open. */
  text: string;
  /** Read out for the ⓘ button, e.g. "About Pause here". */
  label: string;
}

/** A row with a small ⓘ button after its content; tapping it shows or hides an explanation bubble under the row. */
export function InfoTip({ children, text, label }: InfoTipProps) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.container}>
      <View style={styles.row}>
        {children}
        <Pressable
          onPress={() => setOpen(value => !value)}
          hitSlop={14}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ expanded: open }}
          testID="info-tip-button"
        >
          <Ionicons
            name="information-circle-outline"
            size={18}
            color={open ? ACCENT : Colors.text.muted}
          />
        </Pressable>
      </View>
      {open && (
        <Pressable
          style={styles.bubble}
          onPress={() => setOpen(false)}
          accessibilityRole="text"
        >
          <Text style={styles.bubbleText}>{text}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bubble: {
    backgroundColor: Colors.bg.elevated,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bubbleText: {
    color: Colors.text.secondary,
    fontSize: 12,
    lineHeight: 16,
  },
});
