import React from 'react';
import { StyleSheet, View } from 'react-native';
import { RestLengthInput } from '../../../components/rest-length-input';
import { SelectPill } from '../../../components/select-pill';
import { Text } from '../../../components/text';
import { useBehaviorStore } from '../../../store/behavior-store';
import type { BehaviorRestTimer } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { formatRestClock, getBehaviorRestMode } from '../../../utils/rest-timer-utils';

interface Props {
  categoryId: string | undefined;
  value: BehaviorRestTimer | undefined;
  onChange: (value: BehaviorRestTimer | undefined) => void;
}

/** Behavior form: follow the category's rest timer, type an own length, or turn it off for this behavior. */
export function BehaviorRestTimerField({ categoryId, value, onChange }: Props) {
  const category = useBehaviorStore(s => (categoryId ? s.categories.find(c => c.id === categoryId) : undefined));
  const categorySeconds = category?.restTimer?.seconds;
  const mode = getBehaviorRestMode(value, categorySeconds);
  // Off by default: the setting only shows in a category that turns the rest timer on.
  if (!category || !categorySeconds) return null;
  const hint =
    mode === 'inherit'
      ? `Count down after each log, same as ${category.name}`
      : mode === 'own'
        ? `Own length, instead of ${category.name}'s ${formatRestClock(categorySeconds)}`
        : `No rest timer for this behavior (${category.name} rests ${formatRestClock(categorySeconds)})`;

  return (
    <View style={styles.card}>
      <Text style={styles.label}>Rest timer</Text>
      <Text style={styles.hint}>{hint}</Text>
      <View style={styles.segment}>
        <SelectPill
          label={`${category.name} · ${formatRestClock(categorySeconds)}`}
          active={mode === 'inherit'}
          onPress={() => onChange(undefined)}
          activeBtnStyle={styles.segActive}
          activeTextStyle={styles.segActiveText}
          style={styles.segBtn}
        />
        <SelectPill
          label="Custom"
          active={mode === 'own'}
          onPress={() => onChange(value || { seconds: categorySeconds })}
          activeBtnStyle={styles.segActive}
          activeTextStyle={styles.segActiveText}
          style={styles.segBtn}
        />
        <SelectPill
          label="Off"
          active={mode === 'off'}
          onPress={() => onChange(false)}
          activeBtnStyle={styles.segOff}
          activeTextStyle={styles.segOffText}
          style={styles.segBtn}
        />
      </View>
      {mode === 'own' && value ? (
        <RestLengthInput
          value={value.seconds}
          onChange={seconds => onChange({ seconds })}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.bg.input, borderRadius: 8, padding: 12, gap: 10 },
  label: { color: Colors.text.secondary, fontSize: 14, fontWeight: '500' },
  hint: { color: Colors.text.light, fontSize: 12, marginTop: -8 },
  segment: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border.default,
  },
  segBtn: { paddingHorizontal: 12, minHeight: 36 },
  segActive: { backgroundColor: '#13314f' },
  segActiveText: { color: '#8cc8ff', fontWeight: '600' },
  segOff: { backgroundColor: '#3a1a1a' },
  segOffText: { color: Colors.status.dangerLight, fontWeight: '600' },
});
