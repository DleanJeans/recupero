import React from 'react';
import { StyleSheet, View } from 'react-native';
import { MuscleChips } from '../../../components/muscles/muscle-chips';
import { SelectPill } from '../../../components/select-pill';
import { Text } from '../../../components/text';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useMeasurementsStore } from '../../../store/measurements-store';
import type { BehaviorEntry, Muscle } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { getEnabledDefs } from '../../../utils/measurement-utils';
import {
  describeHeldMeasurements,
  formatMuscles,
  getBehaviorMusclesMode,
  toggleMuscle,
} from '../../../utils/muscle-utils';

interface Props {
  categoryId: string | undefined;
  value: BehaviorEntry['muscles'];
  onChange: (value: BehaviorEntry['muscles']) => void;
}

/** Behavior form: follow the category's muscles, pick its own, or none. Shown once the category tracks muscles. */
export function BehaviorMusclesField({ categoryId, value, onChange }: Props) {
  const category = useBehaviorStore(s => (categoryId ? s.categories.find(c => c.id === categoryId) : undefined));
  const enabledIds = useMeasurementsStore(s => s.enabledIds);
  const customDefs = useMeasurementsStore(s => s.customDefs);
  const overrides = useMeasurementsStore(s => s.muscleOverrides);
  const mode = getBehaviorMusclesMode(value);
  // Off by default: only categories with "Muscles worked" on show it, or a behavior that already has muscles.
  if (!category?.muscles && mode === 'inherit') return null;

  const categoryMuscles = category?.muscles ?? [];
  const trained: Muscle[] = mode === 'own' && value ? value : mode === 'inherit' ? categoryMuscles : [];
  const held = describeHeldMeasurements(trained, getEnabledDefs(enabledIds, customDefs), overrides ?? {});
  const hint =
    mode === 'off'
      ? 'Logs of this behavior never hold back a measurement'
      : trained.length === 0
        ? mode === 'own'
          ? 'Pick the muscles this trains'
          : `${category?.name ?? 'Its category'} has no default muscles, so nothing is held back`
        : held
          ? `Each set starts the wait for ${held}`
          : `Trains ${formatMuscles(trained)}`;

  return (
    <View style={styles.card}>
      <Text style={styles.label}>Muscles worked</Text>
      <Text style={styles.hint}>{hint}</Text>
      <View style={styles.segment}>
        {category?.muscles && (
          <SelectPill
            label={`${category.name} · ${categoryMuscles.length === 1 ? formatMuscles(categoryMuscles) : categoryMuscles.length ? `${categoryMuscles.length} muscles` : 'none'}`}
            active={mode === 'inherit'}
            onPress={() => onChange(undefined)}
            activeBtnStyle={styles.segActive}
            activeTextStyle={styles.segActiveText}
            style={[styles.segBtn, styles.segInherit]}
          />
        )}
        <SelectPill
          label="Custom"
          active={mode === 'own'}
          onPress={() => onChange(value || [...categoryMuscles])}
          activeBtnStyle={styles.segActive}
          activeTextStyle={styles.segActiveText}
          style={styles.segBtn}
        />
        <SelectPill
          label="None"
          active={mode === 'off'}
          onPress={() => onChange(false)}
          activeBtnStyle={styles.segOff}
          activeTextStyle={styles.segOffText}
          style={styles.segBtn}
        />
      </View>
      {mode === 'own' && value ? (
        <MuscleChips
          value={value}
          onToggle={muscle => onChange(toggleMuscle(value, muscle))}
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
    maxWidth: '100%',
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border.default,
  },
  segBtn: { paddingHorizontal: 12, minHeight: 36 },
  segInherit: { flexShrink: 1 },
  segActive: { backgroundColor: '#13314f' },
  segActiveText: { color: '#8cc8ff', fontWeight: '600' },
  segOff: { backgroundColor: '#3a1a1a' },
  segOffText: { color: Colors.status.dangerLight, fontWeight: '600' },
});
