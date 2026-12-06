import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { Easing, LinearTransition } from 'react-native-reanimated';
import { AppIcon } from '../../../components/app-icon';
import { Text } from '../../../components/text';
import { useChecklistsStore } from '../../../store/checklists-store';
import type { Checklist } from '../../../types/checklist';
import { CHECKLIST_DEFAULT_EMOJI } from '../../../utils/checklist-utils';
import { Colors } from '../../../utils/colors';
import { CHECKLIST_PILL_HEIGHT } from './checklist-strip-pill';

/** Pills slide sideways into their new place over half a second when swapped. */
const SWAP_LAYOUT = LinearTransition.duration(500).easing(Easing.inOut(Easing.quad));

interface ChecklistStripSortPillProps {
  checklist: Checklist;
  isFirst: boolean;
  isLast: boolean;
}

/** A checklist pill in sort mode: arrows move it earlier or later in the strip. */
export function ChecklistStripSortPill({ checklist, isFirst, isLast }: ChecklistStripSortPillProps) {
  const moveChecklist = useChecklistsStore(state => state.moveChecklist);

  return (
    <Animated.View
      style={styles.pill}
      layout={SWAP_LAYOUT}
    >
      <Pressable
        onPress={() => moveChecklist(checklist.id, -1)}
        disabled={isFirst}
        hitSlop={6}
        style={[styles.arrow, isFirst && styles.disabled]}
        accessibilityRole="button"
        accessibilityLabel={`Move ${checklist.name} earlier`}
      >
        <Ionicons
          name="chevron-back"
          size={16}
          color={Colors.text.primary}
        />
      </Pressable>
      <AppIcon
        value={checklist.emoji}
        fallback={CHECKLIST_DEFAULT_EMOJI}
        style={styles.emoji}
      />
      <Text
        style={styles.name}
        numberOfLines={1}
      >
        {checklist.name}
      </Text>
      <Pressable
        onPress={() => moveChecklist(checklist.id, 1)}
        disabled={isLast}
        hitSlop={6}
        style={[styles.arrow, isLast && styles.disabled]}
        accessibilityRole="button"
        accessibilityLabel={`Move ${checklist.name} later`}
      >
        <Ionicons
          name="chevron-forward"
          size={16}
          color={Colors.text.primary}
        />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pill: {
    height: CHECKLIST_PILL_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 6,
    borderRadius: CHECKLIST_PILL_HEIGHT / 2,
    borderWidth: 1,
    borderColor: Colors.border.light,
    backgroundColor: Colors.bg.card,
  },
  arrow: {
    padding: 4,
  },
  disabled: {
    opacity: 0.25,
  },
  emoji: {
    fontSize: 14,
  },
  name: {
    color: Colors.text.primary,
    fontSize: 13,
    fontWeight: '700',
    maxWidth: 120,
  },
});
