import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { MoodLevel } from '../../types/cue';
import { Colors } from '../../utils/colors';
import { getMoodLevelColor, getMoodLevelName, MOOD_LEVELS } from '../../utils/mood-utils';

interface MoodLevelDotsProps {
  value: MoodLevel;
  onChange: (level: MoodLevel) => void;
}

/** Five dots from low to great: where a mood sits on the mood chart. Stateless. */
export function MoodLevelDots({ value, onChange }: MoodLevelDotsProps) {
  return (
    <View
      style={styles.row}
      accessibilityRole="radiogroup"
    >
      {MOOD_LEVELS.map(level => (
        <Pressable
          key={level}
          style={styles.hit}
          onPress={() => onChange(level)}
          accessibilityRole="radio"
          accessibilityLabel={`${level} of 5, ${getMoodLevelName(level)}`}
          accessibilityState={{ checked: level === value }}
        >
          <View
            style={[styles.dot, level === value && [styles.selected, { backgroundColor: getMoodLevelColor(level) }]]}
          />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexShrink: 0 },
  hit: { width: 34, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 16, height: 16, borderRadius: 8, backgroundColor: Colors.border.default },
  selected: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: Colors.text.secondary },
});
