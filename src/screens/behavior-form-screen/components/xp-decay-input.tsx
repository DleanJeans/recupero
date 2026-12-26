import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CheckboxRow } from '../../../components/checkbox-row';
import type { DurationUnit } from '../../../components/duration-input';
import { Text, TextInput } from '../../../components/text';
import { UnitDropdown } from '../../../components/unit-dropdown';
import { Colors } from '../../../utils/colors';

const DECAY_UNITS: DurationUnit[] = ['hours', 'days', 'weeks', 'months'];
const THEN_UNITS: DurationUnit[] = ['days', 'weeks'];

interface Props {
  enabled: boolean;
  every: number;
  unit: DurationUnit;
  periodLength: number;
  byDuration: boolean;
  /** Whether logs have a duration to count. */
  trackDuration: boolean;
  thenEvery: number;
  thenUnit: DurationUnit;
  onChangeThenEvery: (every: number) => void;
  onThenUnitChange: (unit: DurationUnit) => void;
  onToggleByDuration: () => void;
  onChangePeriodLength: (length: number) => void;
  onToggle: () => void;
  onChangeEvery: (every: number) => void;
  onUnitChange: (unit: DurationUnit) => void;
}

export function XPDecayInput({
  enabled,
  every,
  unit,
  periodLength,
  byDuration,
  trackDuration,
  thenEvery,
  thenUnit,
  onChangeThenEvery,
  onThenUnitChange,
  onToggleByDuration,
  onChangePeriodLength,
  onToggle,
  onChangeEvery,
  onUnitChange,
}: Props) {
  // Typed text while the field is focused, so "7." survives on its way to "7.5" hours.
  const [draft, setDraft] = useState<string | null>(null);
  const durationMode = byDuration && unit !== 'hours';
  return (
    <View>
      <CheckboxRow
        label="Decay XP over time"
        hint={
          unit === 'hours'
            ? 'Lose a day of logs after elapsed time'
            : 'Lose a day of logs when a period misses the target'
        }
        checked={enabled}
        onToggle={onToggle}
        variant="row"
      />
      {enabled && (
        <View style={styles.inputsSection}>
          <Text style={styles.inputsLabel}>{unit === 'hours' ? 'Lose a day every:' : 'Decay if under:'}</Text>
          <View style={styles.inputRow}>
            <View style={styles.numberInputWrap}>
              <TextInput
                style={[styles.numberInput, unit !== 'hours' && styles.numberInputWithSuffix]}
                keyboardType={durationMode ? 'decimal-pad' : 'numeric'}
                value={draft ?? (every === 0 ? '' : String(every))}
                onChangeText={text => {
                  const normalized = text.replace(',', '.');
                  const num = Number(normalized);
                  if (Number.isNaN(num) || num < 0) return;
                  setDraft(durationMode ? normalized : null);
                  onChangeEvery(num);
                }}
                onBlur={() => setDraft(null)}
                placeholder="0"
                placeholderTextColor={Colors.text.faint}
                selectTextOnFocus
              />
              {unit !== 'hours' && (
                <View
                  pointerEvents="none"
                  style={styles.inputSuffixWrap}
                >
                  <Text
                    style={styles.inputSuffix}
                    numberOfLines={1}
                  >
                    {durationMode ? 'hours per' : 'times per'}
                  </Text>
                </View>
              )}
            </View>
            {unit !== 'hours' && (
              <TextInput
                style={[styles.numberInput, styles.periodInput]}
                keyboardType="numeric"
                value={periodLength === 0 ? '' : String(periodLength)}
                onChangeText={text => {
                  const num = Number(text);
                  if (!Number.isNaN(num) && num >= 0) onChangePeriodLength(Math.floor(num));
                }}
                placeholder="1"
                placeholderTextColor={Colors.text.faint}
                selectTextOnFocus
              />
            )}
            <UnitDropdown
              value={unit}
              options={DECAY_UNITS}
              onChange={onUnitChange}
            />
          </View>
          {every === 0 && <Text style={styles.error}>Enter a number above 0</Text>}
          {unit !== 'hours' && !byDuration && (
            <>
              <Text style={styles.inputsLabel}>Then decay every:</Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.numberInput, styles.thenInput]}
                  keyboardType="numeric"
                  value={thenEvery === 0 ? '' : String(thenEvery)}
                  onChangeText={text => {
                    const num = Number(text);
                    if (!Number.isNaN(num) && num >= 0) onChangeThenEvery(num);
                  }}
                  placeholder="Same as above"
                  placeholderTextColor={Colors.text.faint}
                  accessibilityLabel="Then decay every"
                  selectTextOnFocus
                />
                <UnitDropdown
                  value={thenUnit}
                  options={THEN_UNITS}
                  onChange={onThenUnitChange}
                />
              </View>
            </>
          )}
          {unit !== 'hours' && (trackDuration || byDuration) && (
            <CheckboxRow
              label="Count logged hours"
              hint="Under the target, all logs of that period decay"
              checked={byDuration}
              onToggle={onToggleByDuration}
              variant="row"
            />
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  inputsSection: {
    gap: 8,
  },
  error: {
    color: Colors.typeText.undesirable,
    fontSize: 12,
  },
  inputsLabel: {
    color: Colors.text.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  inputRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  numberInputWrap: {
    flex: 1,
    position: 'relative',
  },
  numberInput: {
    backgroundColor: Colors.bg.elevated,
    color: Colors.text.primary,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  thenInput: {
    flex: 1,
  },
  periodInput: {
    width: 56,
    textAlign: 'center',
  },
  numberInputWithSuffix: {
    paddingRight: 86,
  },
  inputSuffixWrap: {
    position: 'absolute',
    right: 12,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  inputSuffix: {
    color: Colors.text.muted,
    fontSize: 14,
  },
});
