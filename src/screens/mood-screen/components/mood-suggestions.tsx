import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Text } from '../../../components/text';
import { useActiveBehaviors } from '../../../hooks/use-active-behaviors';
import { useCuesStore } from '../../../store/cues-store';
import type { MoodId } from '../../../types/cue';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { getMoodSuggestedBehaviorIds, moodCueRef } from '../../../utils/cue-utils';

interface MoodSuggestionsProps {
  moods: readonly MoodId[];
}

/** Behaviours your reminders link to these moods. Nothing when there are none. */
export function MoodSuggestions({ moods }: MoodSuggestionsProps) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const cues = useCuesStore(state => state.cues);
  const behaviors = useActiveBehaviors();
  const suggested = useMemo(() => {
    const ids = new Set(moods.flatMap(mood => getMoodSuggestedBehaviorIds(mood, cues)));
    return behaviors.filter(behavior => ids.has(behavior.id));
  }, [moods, cues, behaviors]);
  if (suggested.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <Text style={styles.heading}>Your reminders suggest</Text>
      <View style={styles.chips}>
        {suggested.map(behavior => (
          <Pressable
            key={behavior.id}
            style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
            onPress={() =>
              navigation.navigate('BehaviorLog', {
                behaviorId: behavior.id,
                initialMode: 'log',
                initialCues: moods.map(moodCueRef),
              })
            }
            accessibilityRole="button"
            accessibilityLabel={`Log ${behavior.name}`}
            accessibilityHint="Double tap to open the behavior log."
          >
            <BehaviorIcon
              behavior={behavior}
              size={20}
            />
            <Text
              style={styles.chipText}
              numberOfLines={1}
            >
              {behavior.name}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 7 },
  heading: { color: Colors.text.muted, fontSize: 13 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.bg.input,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipText: { flexShrink: 1, color: Colors.text.primary, fontSize: 13, fontWeight: '700' },
  pressed: { opacity: 0.72 },
});
