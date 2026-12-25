import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { MoodLevelDots } from '../../../components/cues/mood-level-dots';
import { SheetDialog } from '../../../components/sheet-dialog';
import { Text } from '../../../components/text';
import type { MoodData } from '../../../hooks/use-mood-data';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useCuesStore } from '../../../store/cues-store';
import { useSettingsStore } from '../../../store/settings-store';
import type { MoodId } from '../../../types/cue';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { getMoodOption, moodCueRef } from '../../../utils/cue-utils';
import { getMoodDetail, getMoodLevel, PATTERN_DAYS } from '../../../utils/mood-utils';

interface MoodDetailSheetProps {
  mood: MoodId;
  data: MoodData;
  onClose: () => void;
}

/** One mood: how often and when it shows up, and what you logged because of it. */
export function MoodDetailSheet({ mood, data, onClose }: MoodDetailSheetProps) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const customMoods = useCuesStore(state => state.customMoods);
  const setMoodLevel = useCuesStore(state => state.setMoodLevel);
  const allBehaviors = useBehaviorStore(state => state.behaviors);
  const hidePrivate = useSettingsStore(state => state.hidePrivate);
  const { checkIns, now } = data;
  const detail = useMemo(
    () =>
      getMoodDetail(
        mood,
        checkIns,
        hidePrivate ? allBehaviors.filter(behavior => !behavior.private) : allBehaviors,
        now,
      ),
    [mood, checkIns, allBehaviors, hidePrivate, now],
  );
  const option = getMoodOption(mood, customMoods);
  const times = `${detail.count} ${detail.count === 1 ? 'time' : 'times'} in ${PATTERN_DAYS} days`;

  return (
    <SheetDialog
      title={option.label}
      hint={detail.mostlyWhen ? `${times}, most often ${detail.mostlyWhen}.` : `${times}.`}
      onClose={onClose}
    >
      {detail.behaviors.length > 0 ? (
        <>
          <Text style={styles.heading}>What you did when {option.label}</Text>
          <View style={styles.chips}>
            {detail.behaviors.map(({ behavior, count }) => (
              <View
                key={behavior.id}
                style={styles.chip}
              >
                <BehaviorIcon
                  behavior={behavior}
                  size={16}
                />
                <Text
                  style={styles.chipText}
                  numberOfLines={1}
                >
                  {behavior.name} · {count}
                </Text>
              </View>
            ))}
          </View>
          <Pressable
            onPress={() => {
              onClose();
              navigation.navigate('CueLogs', { cueRef: moodCueRef(mood) });
            }}
            hitSlop={8}
            accessibilityRole="button"
          >
            <Text style={styles.link}>See these logs</Text>
          </Pressable>
        </>
      ) : (
        <Text style={styles.empty}>Pick {option.label} as the cue when you log a behavior, and it shows up here.</Text>
      )}
      <View style={styles.levelRow}>
        <Text style={styles.empty}>Place on the chart</Text>
        <MoodLevelDots
          value={getMoodLevel(mood, data.levels)}
          onChange={level => setMoodLevel(mood, level)}
        />
      </View>
    </SheetDialog>
  );
}

const styles = StyleSheet.create({
  heading: { color: Colors.text.primary, fontSize: 15, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.bg.input,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  chipText: { flexShrink: 1, color: Colors.text.secondary, fontSize: 13 },
  link: { color: Colors.type.desirable, fontSize: 14, fontWeight: '700' },
  empty: { flexShrink: 1, color: Colors.text.muted, fontSize: 13.5 },
  levelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
});
