import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { BehaviorEntry } from '../../types/behavior';
import { Colors } from '../../utils/colors';
import { BehaviorIcon } from '../behavior-icon';
import { Text } from '../text';

interface DoInsteadChipsProps {
  behaviors: BehaviorEntry[];
  onDo: (behaviorId: string) => void;
}

/** "Do instead" row of behaviours that fill the need an urge copes for; a tap logs one. */
export function DoInsteadChips({ behaviors, onDo }: DoInsteadChipsProps) {
  if (behaviors.length === 0) return null;
  return (
    <View style={styles.instead}>
      <Text
        style={styles.insteadLabel}
        numberOfLines={1}
      >
        Do instead
      </Text>
      {behaviors.map(behavior => (
        <Pressable
          key={behavior.id}
          style={({ pressed }) => [styles.insteadChip, pressed && styles.pressed]}
          onPress={() => onDo(behavior.id)}
          accessibilityRole="button"
          accessibilityLabel={`Log ${behavior.name}`}
        >
          <BehaviorIcon
            behavior={behavior}
            size={14}
          />
          <Text
            style={styles.insteadText}
            numberOfLines={1}
          >
            {behavior.name}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.75 },
  instead: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, paddingVertical: 6 },
  insteadLabel: { color: Colors.typeText.desirable, fontSize: 12 },
  insteadChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: 160,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#14532d',
  },
  insteadText: { flexShrink: 1, color: '#bbf7d0', fontSize: 12, fontWeight: '600' },
});
