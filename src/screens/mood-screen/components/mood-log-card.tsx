import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { Text, TextInput } from '../../../components/text';
import { useCheckIn } from '../../../hooks/use-check-in';
import type { MoodData } from '../../../hooks/use-mood-data';
import { useCuesStore } from '../../../store/cues-store';
import type { MoodId } from '../../../types/cue';
import { applyMoodsToNeeds } from '../../../utils/body-need-utils';
import { formatCheckInAgo, getNextCheckInXp } from '../../../utils/checkin-utils';
import { Colors } from '../../../utils/colors';
import { toDateString } from '../../../utils/date-utils';
import { getMoodNames } from '../../../utils/mood-utils';
import { formatTime } from '../../../utils/time-utils';
import { MoodGrid } from './mood-grid';
import { MoodSection } from './mood-section';
import { MoodSuggestions } from './mood-suggestions';

const AGO_CHOICES = [
  { minutes: 0, label: 'Now' },
  { minutes: 30, label: '30 min ago' },
  { minutes: 60, label: '1 h ago' },
  { minutes: 180, label: '3 h ago' },
];

/** The check-in being made. It is already saved: every change saves it again. */
interface Draft {
  ids: string[];
  moods: MoodId[];
  tappedAt: number;
  agoMinutes: number;
  note: string;
  xp: number;
}

export interface MoodLogCardHandle {
  /** Saves the open log's note and closes it, before the log is opened somewhere else. */
  finish: () => void;
}

interface MoodLogCardProps {
  ref?: React.Ref<MoodLogCardHandle>;
  data: MoodData;
  /** The day a new log fell on, so the screen can show it. */
  onLogged: (date: string) => void;
}

/** One tap logs a mood. A second one joins it, and the note and time stay open until Done. */
export function MoodLogCard({ ref, data, onLogged }: MoodLogCardProps) {
  const customMoods = useCuesStore(state => state.customMoods);
  const saveMoodCheckIn = useCuesStore(state => state.saveMoodCheckIn);
  const { events } = useCheckIn();
  const [draft, setDraft] = useState<Draft>();
  const latest = useRef(draft);
  latest.current = draft;

  const last = data.checkIns.filter(checkIn => !draft?.ids.includes(checkIn.key)).at(-1);

  const save = (next: Draft) => {
    const ts = next.tappedAt - next.agoMinutes * 60_000;
    const ids = saveMoodCheckIn(next.ids, { moods: next.moods, ts, note: next.note });
    setDraft(ids.length > 0 ? { ...next, ids } : undefined);
    if (ids.length > 0) onLogged(toDateString(new Date(ts), data.dayCutoffHour));
  };

  const finish = useRef(() => {
    const open = latest.current;
    if (!open) return;
    latest.current = undefined;
    const ts = open.tappedAt - open.agoMinutes * 60_000;
    useCuesStore.getState().saveMoodCheckIn(open.ids, { moods: open.moods, ts, note: open.note });
    setDraft(undefined);
  }).current;
  useImperativeHandle(ref, () => ({ finish }), [finish]);
  // Leaving the screen while typing keeps the note
  useEffect(() => finish, [finish]);

  const pressMood = (mood: MoodId) => {
    if (!draft) {
      const tappedAt = Date.now();
      const xp = getNextCheckInXp(events, 'mood', tappedAt, data.dayCutoffHour);
      save({ ids: [], moods: [mood], tappedAt, agoMinutes: 0, note: '', xp });
      applyMoodsToNeeds([mood]);
      return;
    }
    const adding = !draft.moods.includes(mood);
    save({ ...draft, moods: adding ? [...draft.moods, mood] : draft.moods.filter(item => item !== mood) });
    if (adding) applyMoodsToNeeds([mood]);
  };

  return (
    <MoodSection
      title="How do you feel?"
      detail={last ? `${getMoodNames(last.moods, customMoods)}, ${formatCheckInAgo(last.ts, data.now)}` : undefined}
    >
      <MoodGrid
        compact
        selectedMany={draft?.moods ?? []}
        onSelect={pressMood}
      />
      {draft ? (
        <>
          <View style={styles.logged}>
            <Text
              style={styles.loggedText}
              numberOfLines={1}
            >
              Logged at {formatTime(draft.tappedAt - draft.agoMinutes * 60_000)}
              {draft.xp > 0 ? ` · +${draft.xp} XP` : ''}
            </Text>
            <Pressable
              onPress={() => save({ ...draft, moods: [] })}
              hitSlop={10}
              accessibilityRole="button"
            >
              <Text style={styles.undo}>Undo</Text>
            </Pressable>
          </View>
          <TextInput
            style={styles.note}
            value={draft.note}
            onChangeText={note => setDraft({ ...draft, note })}
            onBlur={() => latest.current && save(latest.current)}
            placeholder="What's on your mind? (optional)"
            placeholderTextColor={Colors.text.muted}
            multiline
            textAlignVertical="top"
            accessibilityLabel="Note"
          />
          <View style={styles.chips}>
            <Text style={styles.chipsLabel}>When</Text>
            {AGO_CHOICES.map(choice => {
              const selected = choice.minutes === draft.agoMinutes;
              return (
                <Pressable
                  key={choice.minutes}
                  style={({ pressed }) => [styles.chip, selected && styles.chipOn, pressed && styles.pressed]}
                  onPress={() => save({ ...draft, agoMinutes: choice.minutes })}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextOn]}>{choice.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <MoodSuggestions moods={draft.moods} />
          <Button
            variant="primary"
            onPress={finish}
          >
            Done
          </Button>
        </>
      ) : null}
    </MoodSection>
  );
}

const styles = StyleSheet.create({
  logged: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  loggedText: { flexShrink: 1, color: Colors.text.secondary, fontSize: 13.5 },
  undo: { color: Colors.type.desirable, fontSize: 14, fontWeight: '700' },
  note: {
    minHeight: 48,
    color: Colors.text.primary,
    backgroundColor: Colors.bg.input,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7 },
  chipsLabel: { color: Colors.text.muted, fontSize: 13 },
  chip: {
    backgroundColor: Colors.bg.input,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  chipOn: { backgroundColor: `${Colors.cue.mood}33`, borderColor: Colors.cue.mood },
  chipText: { color: Colors.text.secondary, fontSize: 13, fontWeight: '600' },
  chipTextOn: { color: Colors.text.primary },
  pressed: { opacity: 0.72 },
});
