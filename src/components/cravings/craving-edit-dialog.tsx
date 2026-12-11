import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBehaviorStore } from '../../store/behavior-store';
import { useCravingsStore } from '../../store/cravings-store';
import type { BehaviorEntry } from '../../types/behavior';
import type { CravingLog, CravingOutcome } from '../../types/craving';
import { Colors } from '../../utils/colors';
import { getCravingTone } from '../../utils/craving-tone';
import {
  getCravingOutcomeChoices,
  getCravingTimeError,
  getFirstLogAtOrAfter,
  shouldOfferLogOnOutcomeChange,
} from '../../utils/craving-utils';
import { formatDateTimeLabel } from '../../utils/date-time-input-utils';
import { formatStopwatchDuration } from '../../utils/stopwatch-utils';
import { formatTime } from '../../utils/time-utils';
import { BehaviorIcon } from '../behavior-icon';
import { CheckboxRow } from '../checkbox-row';
import { DateTimeButton } from '../date-time-button';
import { Text } from '../text';

interface CravingEditDialogProps {
  craving: CravingLog;
  behavior: BehaviorEntry;
  redirectName?: string;
  onClose: () => void;
}

/** Fix a past craving: when it started and ended, how it went, or delete it. */
export function CravingEditDialog({ craving, behavior, redirectName, onClose }: CravingEditDialogProps) {
  const insets = useSafeAreaInsets();
  const updateCraving = useCravingsStore(state => state.updateCraving);
  const discardCraving = useCravingsStore(state => state.discardCraving);
  const logBehavior = useBehaviorStore(state => state.logBehavior);
  const [start, setStart] = useState(craving.startedAt);
  const [end, setEnd] = useState(craving.endedAt ?? craving.startedAt);
  const [outcome, setOutcome] = useState<CravingOutcome>(craving.outcome ?? 'resisted');
  const [alsoLog, setAlsoLog] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const tone = getCravingTone(behavior.type);
  const error = getCravingTimeError(start, end, Date.now());
  const offerLog = shouldOfferLogOnOutcomeChange(craving.outcome, outcome);
  const choices = getCravingOutcomeChoices(craving, behavior.type);
  // The behaviour's first log after the start: most likely when the craving really ended (e.g. an auto-logged game).
  const nextLog = getFirstLogAtOrAfter(behavior.logs, start);

  const save = () => {
    if (error) return;
    updateCraving(craving.id, { startedAt: start, endedAt: end, outcome });
    if (offerLog && alsoLog) logBehavior(behavior.id, end);
    onClose();
  };

  const remove = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    discardCraving(craving.id);
    onClose();
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, { paddingTop: 24 + insets.top, paddingBottom: 24 + insets.bottom }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close"
        />
        <View style={styles.sheet}>
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.header}>
              <BehaviorIcon
                behavior={behavior}
                size={28}
              />
              <Text
                style={styles.title}
                numberOfLines={1}
              >
                {behavior.name} craving
              </Text>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Started</Text>
              <DateTimeButton
                value={start}
                onChange={setStart}
                accessibilityLabel={`Started ${formatDateTimeLabel(start)}. Change`}
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Ended</Text>
              <DateTimeButton
                value={end}
                onChange={setEnd}
                accessibilityLabel={`Ended ${formatDateTimeLabel(end)}. Change`}
              />
            </View>
            <Text style={[styles.duration, error != null && styles.error]}>
              {error ?? `Lasted ${formatStopwatchDuration(end - start)}`}
            </Text>
            {nextLog != null && nextLog !== end && (
              <Pressable
                style={({ pressed }) => [styles.suggest, pressed && styles.pressed]}
                onPress={() => {
                  setEnd(nextLog);
                  setOutcome('gaveIn');
                  setAlsoLog(false);
                }}
                accessibilityRole="button"
              >
                <Text style={styles.suggestText}>
                  End at your next {behavior.name} log: {formatDateTimeLabel(nextLog)}
                </Text>
              </Pressable>
            )}

            <View style={styles.choices}>
              {choices.map(choice => {
                const active = choice.outcome === outcome;
                const label = choice.outcome === 'redirected' && redirectName ? `→ ${redirectName}` : choice.label;
                return (
                  <Pressable
                    key={choice.outcome}
                    style={({ pressed }) => [
                      styles.choice,
                      active && { backgroundColor: tone.accent },
                      pressed && styles.pressed,
                    ]}
                    onPress={() => setOutcome(choice.outcome)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                  >
                    <Text
                      style={[styles.choiceText, active && { color: tone.onAccent }]}
                      numberOfLines={1}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {offerLog && (
              <CheckboxRow
                label={`Also log ${behavior.name} at ${formatTime(end)}`}
                hint="Tick this if you didn't log it at the time."
                checked={alsoLog}
                onToggle={() => setAlsoLog(value => !value)}
              />
            )}
          </ScrollView>
          <View style={styles.actions}>
            <Pressable
              style={({ pressed }) => [styles.delete, pressed && styles.pressed]}
              onPress={remove}
              accessibilityRole="button"
            >
              <Text style={styles.deleteText}>{confirmDelete ? 'Tap again to delete' : 'Delete'}</Text>
            </Pressable>
            <View style={styles.spacer} />
            <Pressable
              style={({ pressed }) => [styles.save, error != null && styles.disabled, pressed && styles.pressed]}
              onPress={save}
              disabled={error != null}
              accessibilityRole="button"
            >
              <Text style={styles.saveText}>Save</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', paddingHorizontal: 20, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: Colors.bg.card,
    borderRadius: 14,
    maxHeight: '100%',
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    overflow: 'hidden',
  },
  content: { padding: 16, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  title: { flex: 1, color: Colors.text.primary, fontSize: 17, fontWeight: '700' },
  field: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { color: Colors.text.secondary, fontSize: 14 },
  suggest: { backgroundColor: Colors.bg.input, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 },
  suggestText: { color: Colors.text.secondary, fontSize: 13, fontWeight: '600' },
  duration: { color: Colors.text.muted, fontSize: 12 },
  error: { color: Colors.status.dangerLight },
  choices: { flexDirection: 'row', gap: 6, marginTop: 4 },
  choice: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: Colors.bg.input,
  },
  choiceText: { color: Colors.text.light, fontSize: 13, fontWeight: '700' },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.border.default,
  },
  spacer: { flex: 1 },
  delete: { paddingHorizontal: 10, paddingVertical: 10 },
  deleteText: { color: Colors.status.dangerLight, fontSize: 14, fontWeight: '600' },
  save: { backgroundColor: Colors.text.primary, borderRadius: 10, paddingHorizontal: 22, paddingVertical: 10 },
  saveText: { color: Colors.bg.primary, fontSize: 15, fontWeight: '700' },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
});
