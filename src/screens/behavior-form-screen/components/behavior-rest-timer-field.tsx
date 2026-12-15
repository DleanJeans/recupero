import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CheckboxRow } from '../../../components/checkbox-row';
import { RestLengthChips } from '../../../components/rest-length-chips';
import { SelectPill } from '../../../components/select-pill';
import { useBehaviorStore } from '../../../store/behavior-store';
import type { BehaviorRestTimer } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import {
  DEFAULT_REST_SECONDS,
  formatRestClock,
  getBehaviorRestMode,
  toggleBehaviorRestTimer,
} from '../../../utils/rest-timer-utils';

interface Props {
  categoryId: string | undefined;
  value: BehaviorRestTimer | undefined;
  onChange: (value: BehaviorRestTimer | undefined) => void;
}

/** Behavior form: follow the category's rest timer, use an own length, or turn it off for this behavior. */
export function BehaviorRestTimerField({ categoryId, value, onChange }: Props) {
  const category = useBehaviorStore(s => (categoryId ? s.categories.find(c => c.id === categoryId) : undefined));
  const categorySeconds = category?.restTimer?.seconds;
  const mode = getBehaviorRestMode(value, categorySeconds);
  const categoryLabel = category && categorySeconds ? `${category.name} · ${formatRestClock(categorySeconds)}` : '';
  const hint =
    mode === 'inherit'
      ? `Count down after each log, same as ${category?.name ?? 'its category'}`
      : mode === 'own'
        ? categorySeconds
          ? `Own length, instead of ${category?.name}'s ${formatRestClock(categorySeconds)}`
          : 'Count down after each log'
        : categorySeconds
          ? `Off for this behavior (${category?.name} rests ${formatRestClock(categorySeconds)})`
          : 'Count down between sets after each log';

  return (
    <CheckboxRow
      label="Rest timer"
      hint={hint}
      checked={mode !== 'off'}
      onToggle={() => onChange(toggleBehaviorRestTimer(value, categorySeconds))}
    >
      {mode !== 'off' && (
        <View style={styles.body}>
          {categorySeconds ? (
            <View style={styles.segment}>
              <SelectPill
                label={categoryLabel}
                active={mode === 'inherit'}
                onPress={() => onChange(undefined)}
                activeBtnStyle={styles.segActive}
                activeTextStyle={styles.segActiveText}
                style={styles.segBtn}
              />
              <SelectPill
                label="Custom"
                active={mode === 'own'}
                onPress={() => onChange(value || { seconds: categorySeconds ?? DEFAULT_REST_SECONDS })}
                activeBtnStyle={styles.segActive}
                activeTextStyle={styles.segActiveText}
                style={styles.segBtn}
              />
            </View>
          ) : null}
          <RestLengthChips
            value={value ? value.seconds : categorySeconds}
            onChange={seconds => onChange({ seconds })}
          />
        </View>
      )}
    </CheckboxRow>
  );
}

const styles = StyleSheet.create({
  body: { gap: 10, paddingTop: 4 },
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
});
