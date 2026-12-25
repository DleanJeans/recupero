import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { IconTile } from '../../../components/icon-tile';
import { Text } from '../../../components/text';
import type { MoodData } from '../../../hooks/use-mood-data';
import { useCuesStore } from '../../../store/cues-store';
import { useSettingsStore } from '../../../store/settings-store';
import { Colors } from '../../../utils/colors';
import { getMoodOption } from '../../../utils/cue-utils';
import { describeDay, formatDateDisplay } from '../../../utils/date-utils';
import {
  getCheckInLevelValue,
  getMoodLevelColor,
  getMoodLevelEmoji,
  getMoodLevelName,
  getMoodNames,
  type MoodCheckIn,
  type MoodFactor,
} from '../../../utils/mood-utils';
import { formatTime } from '../../../utils/time-utils';
import { MoodSection } from './mood-section';

interface MoodDayCardProps {
  data: MoodData;
  date: string;
  sleepHours?: number;
  factors: readonly MoodFactor[];
  onEdit: (checkIn: MoodCheckIn) => void;
  onAdd: () => void;
}

/** The open day: what it had, and its mood logs to edit. */
export function MoodDayCard({ data, date, sleepHours, factors, onEdit, onAdd }: MoodDayCardProps) {
  const customMoods = useCuesStore(state => state.customMoods);
  const hideNotes = useSettingsStore(state => state.hidePrivate);
  const day = data.days.get(date);
  // Sleep has its own chip with the hours
  const had = factors.filter(factor => factor.id !== 'sleep' && factor.dates.has(date));
  const isToday = date === data.today;

  return (
    <MoodSection
      title={isToday ? 'Today' : `${describeDay(date, data.dayCutoffHour)} · ${formatDateDisplay(date)}`}
      detail={day ? `${getMoodLevelEmoji(day.value)} ${getMoodLevelName(day.value)}` : undefined}
    >
      {sleepHours != null || had.length > 0 ? (
        <View style={styles.chips}>
          {sleepHours != null ? (
            <View style={styles.chip}>
              <Text style={styles.chipText}>😴 {sleepHours.toFixed(1)} h sleep</Text>
            </View>
          ) : null}
          {had.map(factor => (
            <View
              key={factor.id}
              style={styles.chip}
            >
              <AppIcon
                value={factor.behavior ? factor.behavior.icon : factor.icon}
                fallback="⏱️"
                size={14}
              />
              <Text
                style={styles.chipText}
                numberOfLines={1}
              >
                {factor.label}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {day ? (
        <View>
          {[...day.checkIns].reverse().map(checkIn => {
            const names = getMoodNames(checkIn.moods, customMoods);
            return (
              <Pressable
                key={checkIn.key}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                onPress={() => onEdit(checkIn)}
                accessibilityRole="button"
                accessibilityLabel={`${names}, ${formatTime(checkIn.ts)}. Edit`}
              >
                <IconTile
                  value={getMoodOption(checkIn.moods[0], customMoods).emoji}
                  size={40}
                  radius={11}
                  emojiSize={21}
                  style={{
                    backgroundColor: `${getMoodLevelColor(getCheckInLevelValue(checkIn, data.levels))}55`,
                  }}
                />
                <View style={styles.copy}>
                  <Text style={styles.name}>{names}</Text>
                  <Text style={styles.time}>{formatTime(checkIn.ts)}</Text>
                  {checkIn.note ? (
                    <Text style={hideNotes ? styles.time : styles.note}>
                      {hideNotes ? 'Note hidden' : checkIn.note}
                    </Text>
                  ) : null}
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={Colors.text.faint}
                />
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Text style={styles.empty}>Nothing logged this day.</Text>
      )}
      <Pressable
        onPress={onAdd}
        hitSlop={8}
        accessibilityRole="button"
      >
        <Text style={styles.add}>+ Add a mood {isToday ? 'earlier today' : 'for this day'}</Text>
      </Pressable>
    </MoodSection>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.bg.input,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipText: { flexShrink: 1, color: Colors.text.secondary, fontSize: 12.5 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: Colors.bg.input,
  },
  pressed: { opacity: 0.72 },
  copy: { flex: 1, minWidth: 0 },
  name: { color: Colors.text.primary, fontSize: 15, fontWeight: '700' },
  time: { color: Colors.text.muted, fontSize: 13 },
  note: { color: Colors.text.secondary, fontSize: 13.5, marginTop: 2 },
  empty: { color: Colors.text.muted, fontSize: 13 },
  add: { color: Colors.type.desirable, fontSize: 14, fontWeight: '700', paddingVertical: 4 },
});
