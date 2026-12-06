import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useScreenUiStore } from '../../../store/screen-ui-store';
import { Colors } from '../../../utils/colors';

const RESET_COLOR = '#93c5fd';

/** Header over the sorted Routines list ("Most XP · Weekly decay") with a Reset back to Recent. */
export const SortedSectionHeader = React.memo(function SortedSectionHeader({ title }: { title: string }) {
  const reset = useScreenUiStore(s => s.resetHomeBehaviorSort);
  return (
    <View style={styles.header}>
      <Text
        style={styles.title}
        numberOfLines={1}
      >
        {title}
      </Text>
      <Pressable
        style={({ pressed }) => [styles.reset, pressed && styles.pressed]}
        onPress={reset}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Reset sort to Recent"
      >
        <Ionicons
          name="close-circle"
          size={15}
          color={RESET_COLOR}
        />
        <Text style={styles.resetLabel}>Reset</Text>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
    marginBottom: 4,
    marginHorizontal: 16,
  },
  title: {
    flex: 1,
    color: Colors.text.faint,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  reset: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pressed: { opacity: 0.6 },
  resetLabel: { color: RESET_COLOR, fontSize: 12, fontWeight: '700' },
});
