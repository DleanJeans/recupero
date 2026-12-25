import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Text } from '../../../components/text';
import type { MoodData } from '../../../hooks/use-mood-data';
import { useCuesStore } from '../../../store/cues-store';
import type { MoodId } from '../../../types/cue';
import { getMoodMix } from '../../../utils/checkin-utils';
import { Colors } from '../../../utils/colors';
import { getMoodOption } from '../../../utils/cue-utils';
import { getMoodLevel, getMoodLevelColor, PATTERN_DAYS } from '../../../utils/mood-utils';
import { MoodSection } from './mood-section';

interface MoodMixCardProps {
  data: MoodData;
  onOpenMood: (mood: MoodId) => void;
}

/** How often each mood was logged. Tap one for when it shows up. */
export function MoodMixCard({ data, onOpenMood }: MoodMixCardProps) {
  const moodLogs = useCuesStore(state => state.moodLogs);
  const customMoods = useCuesStore(state => state.customMoods);
  const mix = useMemo(() => getMoodMix(moodLogs, PATTERN_DAYS, data.now), [moodLogs, data.now]);
  const most = mix[0]?.count ?? 1;
  return (
    <MoodSection
      title="Mood mix"
      detail={`${PATTERN_DAYS} days`}
    >
      {mix.length === 0 ? (
        <Text style={styles.hint}>Log a mood to see your mix.</Text>
      ) : (
        <>
          <View>
            {mix.map(({ mood, count }) => {
              const option = getMoodOption(mood, customMoods);
              return (
                <Pressable
                  key={mood}
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                  onPress={() => onOpenMood(mood)}
                  accessibilityRole="button"
                  accessibilityLabel={`${option.label}, ${count} ${count === 1 ? 'time' : 'times'}`}
                >
                  <View style={styles.icon}>
                    <AppIcon
                      value={option.emoji}
                      size={19}
                    />
                  </View>
                  <Text
                    style={styles.label}
                    numberOfLines={1}
                  >
                    {option.label}
                  </Text>
                  <View style={styles.track}>
                    <View
                      style={[
                        styles.bar,
                        {
                          width: `${(count / most) * 100}%`,
                          backgroundColor: getMoodLevelColor(getMoodLevel(mood, data.levels)),
                        },
                      ]}
                    />
                  </View>
                  <Text
                    style={styles.count}
                    numberOfLines={1}
                  >
                    {count}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.hint}>Tap a mood to see when it shows up and what you do next.</Text>
        </>
      )}
    </MoodSection>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40 },
  pressed: { opacity: 0.72 },
  icon: { width: 26, alignItems: 'center' },
  label: { width: 76, flexShrink: 0, color: Colors.text.primary, fontSize: 14 },
  track: { flex: 1, minWidth: 0, height: 9 },
  bar: { height: '100%', minWidth: 3, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  count: {
    minWidth: 26,
    flexShrink: 0,
    color: Colors.text.primary,
    fontSize: 13.5,
    fontWeight: '700',
    textAlign: 'right',
  },
  hint: { color: Colors.text.muted, fontSize: 12.5 },
});
