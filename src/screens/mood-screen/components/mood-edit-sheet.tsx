import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Button } from '../../../components/button';
import { SheetDialog } from '../../../components/sheet-dialog';
import { Text, TextInput } from '../../../components/text';
import { TimeOfDayButton } from '../../../components/time-of-day-button';
import { useCuesStore } from '../../../store/cues-store';
import { useSettingsStore } from '../../../store/settings-store';
import type { MoodId } from '../../../types/cue';
import { Colors } from '../../../utils/colors';
import { getMoodOptions } from '../../../utils/cue-utils';
import { timestampForDateTime } from '../../../utils/date-utils';
import { type MoodCheckIn, sortMoodsByLevel } from '../../../utils/mood-utils';

/** Hour a mood added to an earlier day starts at. */
const DEFAULT_HOUR = 20;

interface MoodEditSheetProps {
  /** The day the log is on. */
  date: string;
  /** The log to edit; without it a new one is added to `date`. */
  checkIn?: MoodCheckIn;
  onClose: () => void;
}

/** Changes a mood log's moods, time and note, deletes it, or adds one to an earlier day. */
export function MoodEditSheet({ date, checkIn, onClose }: MoodEditSheetProps) {
  const customMoods = useCuesStore(state => state.customMoods);
  const levels = useCuesStore(state => state.moodLevels);
  const saveMoodCheckIn = useCuesStore(state => state.saveMoodCheckIn);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const hideNotes = useSettingsStore(state => state.hidePrivate);
  const [moods, setMoods] = useState<MoodId[]>(checkIn?.moods ?? []);
  const [ts, setTs] = useState(
    () => checkIn?.ts ?? Math.min(Date.now(), timestampForDateTime(date, DEFAULT_HOUR, 0, dayCutoffHour)),
  );
  const [note, setNote] = useState(checkIn?.note ?? '');

  const save = () => {
    saveMoodCheckIn(checkIn?.ids ?? [], { moods, ts, note });
    onClose();
  };

  const confirmDelete = () => {
    if (!checkIn) return;
    Alert.alert('Delete this mood log?', 'Its note is deleted too.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          saveMoodCheckIn(checkIn.ids, { moods: [], ts: checkIn.ts });
          onClose();
        },
      },
    ]);
  };

  return (
    <SheetDialog
      title={checkIn ? 'Edit log' : 'Add a mood'}
      onClose={onClose}
    >
      <View style={styles.chips}>
        {sortMoodsByLevel(getMoodOptions(customMoods), levels).map(option => {
          const selected = moods.includes(option.id);
          return (
            <Pressable
              key={option.id}
              style={({ pressed }) => [styles.chip, selected && styles.chipOn, pressed && styles.pressed]}
              onPress={() =>
                setMoods(list => (selected ? list.filter(item => item !== option.id) : [...list, option.id]))
              }
              accessibilityRole="checkbox"
              accessibilityLabel={option.label}
              accessibilityState={{ checked: selected }}
            >
              <AppIcon
                value={option.emoji}
                size={17}
              />
              <Text style={[styles.chipText, selected && styles.chipTextOn]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.timeRow}>
        <Text style={styles.label}>Time</Text>
        <TimeOfDayButton
          value={ts}
          onPick={(hours, minutes) =>
            setTs(Math.min(Date.now(), timestampForDateTime(date, hours, minutes, dayCutoffHour)))
          }
          accessibilityLabel="Time"
        />
      </View>
      {hideNotes && checkIn?.note ? (
        <Text style={styles.label}>Its note is hidden while Hide private behaviors is on.</Text>
      ) : (
        <TextInput
          style={styles.note}
          value={note}
          onChangeText={setNote}
          placeholder="Note (optional)"
          placeholderTextColor={Colors.text.muted}
          multiline
          textAlignVertical="top"
          accessibilityLabel="Note"
        />
      )}
      <View style={styles.actions}>
        {checkIn ? (
          <Button
            variant="danger"
            onPress={confirmDelete}
          >
            Delete
          </Button>
        ) : null}
        <Button
          variant="primary"
          style={styles.save}
          disabled={moods.length === 0}
          onPress={save}
        >
          Save
        </Button>
      </View>
    </SheetDialog>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.bg.input,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipOn: { backgroundColor: `${Colors.cue.mood}33`, borderColor: Colors.cue.mood },
  chipText: { color: Colors.text.secondary, fontSize: 14, fontWeight: '600' },
  chipTextOn: { color: Colors.text.primary },
  pressed: { opacity: 0.72 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { color: Colors.text.muted, fontSize: 14 },
  note: {
    minHeight: 84,
    color: Colors.text.primary,
    backgroundColor: Colors.bg.input,
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
  },
  actions: { flexDirection: 'row', alignItems: 'stretch', gap: 9 },
  save: { flex: 1 },
});
