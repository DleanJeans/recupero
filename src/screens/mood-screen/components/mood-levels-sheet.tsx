import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { AddCueOptionModal } from '../../../components/cues/add-cue-option-modal';
import { MoodLevelDots } from '../../../components/cues/mood-level-dots';
import { SheetDialog } from '../../../components/sheet-dialog';
import { Text } from '../../../components/text';
import { useCuesStore } from '../../../store/cues-store';
import { Colors } from '../../../utils/colors';
import { getMoodOptions } from '../../../utils/cue-utils';
import { getMoodLevel } from '../../../utils/mood-utils';

/** Every mood and where it sits on the chart. */
export function MoodLevelsSheet({ onClose }: { onClose: () => void }) {
  const customMoods = useCuesStore(state => state.customMoods);
  const levels = useCuesStore(state => state.moodLevels);
  const setMoodLevel = useCuesStore(state => state.setMoodLevel);
  const [adding, setAdding] = useState(false);
  return (
    <SheetDialog
      title="Your moods"
      hint="Where each mood sits on the chart, from low to great."
      onClose={onClose}
    >
      <View>
        {getMoodOptions(customMoods).map(option => (
          <View
            key={option.id}
            style={styles.row}
          >
            <View style={styles.icon}>
              <AppIcon
                value={option.emoji}
                size={21}
              />
            </View>
            <Text
              style={styles.label}
              numberOfLines={1}
            >
              {option.label}
            </Text>
            <MoodLevelDots
              value={getMoodLevel(option.id, levels)}
              onChange={level => setMoodLevel(option.id, level)}
            />
          </View>
        ))}
      </View>
      <Pressable
        onPress={() => setAdding(true)}
        hitSlop={8}
        accessibilityRole="button"
      >
        <Text style={styles.add}>+ Add a mood</Text>
      </Pressable>
      <AddCueOptionModal
        kind={adding ? 'mood' : undefined}
        onClose={() => setAdding(false)}
      />
    </SheetDialog>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46 },
  icon: { width: 30, alignItems: 'center' },
  label: { flex: 1, minWidth: 0, color: Colors.text.primary, fontSize: 15 },
  add: { color: Colors.type.desirable, fontSize: 14, fontWeight: '700', paddingVertical: 6 },
});
