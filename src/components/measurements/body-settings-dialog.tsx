import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardVisible } from '../../hooks/use-keyboard-visible';
import { useMeasurementsStore } from '../../store/measurements-store';
import type { Muscle } from '../../types/behavior';
import type { BodyUnits, MeasurementDef, WeightGoalDirection } from '../../types/measurement';
import { Colors } from '../../utils/colors';
import {
  displayUnit,
  fromDisplay,
  getMeasurementDefs,
  parseMeasurementInput,
  toDisplay,
  WEIGHT_ID,
} from '../../utils/measurement-utils';
import {
  DEFAULT_RECOVERY_HOURS,
  formatMuscles,
  getMeasurementMuscles,
  MAX_RECOVERY_HOURS,
  MIN_RECOVERY_HOURS,
  RECOVERY_HOUR_CHOICES,
  toggleMuscle,
} from '../../utils/muscle-utils';
import { AppModal } from '../app-modal';
import { Button } from '../button';
import { MuscleChips } from '../muscles/muscle-chips';
import { Text, TextInput } from '../text';

const DIRECTIONS: ReadonlyArray<{ value: WeightGoalDirection; label: string }> = [
  { value: 'gain', label: 'Gain' },
  { value: 'lose', label: 'Lose' },
  { value: 'keep', label: 'Keep' },
];

const UNITS: ReadonlyArray<{ value: BodyUnits; label: string }> = [
  { value: 'metric', label: 'kg, cm' },
  { value: 'imperial', label: 'lb, in' },
];

/** Goal weight, units and which tape measurements the Body screen tracks. */
export function BodySettingsDialog({ onClose }: { onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const keyboardUp = useKeyboardVisible();
  const store = useMeasurementsStore();
  const [direction, setDirection] = useState(store.goalDirection);
  const [units, setUnits] = useState(store.units);
  const [goal, setGoal] = useState(store.goalKg != null ? toDisplay(store.goalKg, 'kg', store.units).toFixed(1) : '');
  const [enabled, setEnabled] = useState<string[]>(store.enabledIds);
  const [newName, setNewName] = useState('');
  const defs = getMeasurementDefs(store.customDefs).filter(def => def.id !== WEIGHT_ID);
  const [recoveryHours, setRecoveryHours] = useState(store.recoveryHours ?? DEFAULT_RECOVERY_HOURS);
  const [waitHours, setWaitHours] = useState<Record<string, number>>(store.waitHours ?? {});
  const [overrides, setOverrides] = useState<Record<string, Muscle[]>>(store.muscleOverrides ?? {});
  const [split, setSplit] = useState<string[]>(store.splitIds ?? []);
  const [expanded, setExpanded] = useState<string | null>(null);

  const stepRecovery = (delta: number) =>
    setRecoveryHours(hours => Math.min(MAX_RECOVERY_HOURS, Math.max(MIN_RECOVERY_HOURS, hours + delta)));

  const toggleDefMuscle = (def: MeasurementDef, muscle: Muscle) => {
    const next = toggleMuscle(getMeasurementMuscles(def, overrides), muscle);
    setOverrides(prev => {
      const { [def.id]: _old, ...rest } = prev;
      // Back to the built-in muscles = no override.
      return JSON.stringify(next) === JSON.stringify(def.muscles ?? []) ? rest : { ...rest, [def.id]: next };
    });
  };

  const setDefWait = (id: string, hours: number | undefined) =>
    setWaitHours(prev => {
      const { [id]: _old, ...rest } = prev;
      return hours == null ? rest : { ...rest, [id]: hours };
    });

  const changeUnits = (next: BodyUnits) => {
    // Keep the typed goal meaning the same weight.
    const value = parseMeasurementInput(goal);
    if (value != null) setGoal(toDisplay(fromDisplay(value, 'kg', units), 'kg', next).toFixed(1));
    setUnits(next);
  };

  const toggleSplit = (id: string) =>
    setSplit(prev => (prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]));

  const toggle = (id: string) =>
    setEnabled(prev => (prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]));

  const addCustom = () => {
    const name = newName.trim();
    if (!name) return;
    const id = store.addCustomDef(name, 'cm');
    setEnabled(prev => [...prev, id]);
    setNewName('');
  };

  const save = () => {
    const value = parseMeasurementInput(goal);
    store.setGoal(value == null ? undefined : fromDisplay(value, 'kg', units), direction);
    store.setUnits(units);
    // Keep the built-in list order, custom ones after.
    store.setSplitIds(split);
    store.setEnabledIds(defs.map(def => def.id).filter(id => enabled.includes(id)));
    store.setRecovery(recoveryHours, waitHours, overrides);
    onClose();
  };

  return (
    <AppModal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.overlay,
          keyboardUp && styles.overlayTop,
          { paddingTop: 24 + (keyboardUp ? insets.top : 0), paddingBottom: 24 + insets.bottom },
        ]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close"
        />
        <View style={styles.sheet}>
          <Text style={styles.title}>Body settings</Text>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.form}
          >
            <Text style={styles.label}>Weight goal</Text>
            <View style={styles.chips}>
              {DIRECTIONS.map(item => (
                <Pressable
                  key={item.value}
                  style={[styles.chip, direction === item.value && styles.chipOn]}
                  onPress={() => setDirection(item.value)}
                  accessibilityRole="button"
                >
                  <Text style={[styles.chipText, direction === item.value && styles.chipTextOn]}>{item.label}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.inputRow}>
              <TextInput
                style={styles.input}
                value={goal}
                onChangeText={setGoal}
                keyboardType="decimal-pad"
                placeholder="Goal weight (optional)"
                placeholderTextColor={Colors.text.faint}
                accessibilityLabel="Goal weight"
              />
              <Text style={styles.suffix}>{displayUnit('kg', units)}</Text>
            </View>
            <Text style={styles.label}>Units</Text>
            <View style={styles.chips}>
              {UNITS.map(item => (
                <Pressable
                  key={item.value}
                  style={[styles.chip, units === item.value && styles.chipOn]}
                  onPress={() => changeUnits(item.value)}
                  accessibilityRole="button"
                >
                  <Text style={[styles.chipText, units === item.value && styles.chipTextOn]}>{item.label}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.label}>Wait after training</Text>
            <View style={styles.waitRow}>
              <Text style={styles.waitHint}>From the last set for any of a measurement’s muscles</Text>
              <View style={styles.stepper}>
                <Button
                  variant="icon"
                  onPress={() => stepRecovery(-12)}
                  accessibilityLabel="Wait 12 hours less"
                  style={styles.stepButton}
                >
                  <Text style={styles.stepText}>−</Text>
                </Button>
                <Text
                  style={styles.stepValue}
                  numberOfLines={1}
                >{`${recoveryHours} h`}</Text>
                <Button
                  variant="icon"
                  onPress={() => stepRecovery(12)}
                  accessibilityLabel="Wait 12 hours more"
                  style={styles.stepButton}
                >
                  <Text style={styles.stepText}>+</Text>
                </Button>
              </View>
            </View>
            <Text style={styles.label}>Measurements to track</Text>
            <View style={styles.list}>
              {defs.map(def => {
                const on = enabled.includes(def.id);
                const muscles = getMeasurementMuscles(def, overrides);
                const ownWait = waitHours[def.id];
                const open = expanded === def.id;
                return (
                  <View key={def.id}>
                    <View style={styles.row}>
                      <Pressable
                        style={styles.rowMain}
                        onPress={() => toggle(def.id)}
                        accessibilityRole="checkbox"
                        accessibilityLabel={def.name}
                        accessibilityState={{ checked: on }}
                      >
                        <View style={[styles.box, on && styles.boxOn]}>{on && <Text style={styles.tick}>✓</Text>}</View>
                        <View style={styles.rowTextBox}>
                          <Text
                            style={styles.rowText}
                            numberOfLines={1}
                          >
                            {def.name}
                          </Text>
                          <Text
                            style={styles.rowSub}
                            numberOfLines={1}
                          >
                            {muscles.length ? formatMuscles(muscles) : 'Not held back by workouts'}
                          </Text>
                        </View>
                      </Pressable>
                      <Pressable
                        style={styles.waitButton}
                        onPress={() => setExpanded(open ? null : def.id)}
                        hitSlop={6}
                        accessibilityRole="button"
                        accessibilityLabel={`Muscles and wait for ${def.name}`}
                      >
                        <Text
                          style={[styles.waitText, ownWait != null && styles.waitOwn]}
                          numberOfLines={1}
                        >
                          {`${ownWait != null ? `${ownWait} h` : 'Default'} ${open ? '▴' : '▾'}`}
                        </Text>
                      </Pressable>
                    </View>
                    {open && (
                      <View style={styles.expand}>
                        {def.canSplitSides && (
                          <Pressable
                            style={[styles.waitChip, styles.splitChip, split.includes(def.id) && styles.chipOn]}
                            onPress={() => toggleSplit(def.id)}
                            accessibilityRole="switch"
                            accessibilityState={{ checked: split.includes(def.id) }}
                          >
                            <Text
                              style={[styles.chipText, split.includes(def.id) && styles.chipTextOn]}
                              numberOfLines={1}
                            >
                              Measure left and right separately
                            </Text>
                          </Pressable>
                        )}
                        <MuscleChips
                          value={muscles}
                          onToggle={muscle => toggleDefMuscle(def, muscle)}
                        />
                        <View style={styles.waitChips}>
                          {[undefined, ...RECOVERY_HOUR_CHOICES].map(hours => {
                            const picked = ownWait === hours;
                            return (
                              <Pressable
                                key={hours ?? 'default'}
                                style={[styles.waitChip, picked && styles.chipOn]}
                                onPress={() => setDefWait(def.id, hours)}
                                accessibilityRole="radio"
                                accessibilityState={{ selected: picked }}
                              >
                                <Text style={[styles.chipText, picked && styles.chipTextOn]}>
                                  {hours == null ? `Default · ${recoveryHours} h` : `${hours} h`}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
            <View style={styles.inputRow}>
              <TextInput
                style={styles.input}
                value={newName}
                onChangeText={setNewName}
                placeholder="Add your own (cm)"
                placeholderTextColor={Colors.text.faint}
                onSubmitEditing={addCustom}
                accessibilityLabel="New measurement name"
              />
              <Button
                onPress={addCustom}
                disabled={!newName.trim()}
              >
                Add
              </Button>
            </View>
          </ScrollView>
          <View style={styles.actions}>
            <Button onPress={onClose}>Cancel</Button>
            <Button
              variant="primary"
              onPress={save}
            >
              Save
            </Button>
          </View>
        </View>
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', paddingHorizontal: 20, backgroundColor: 'rgba(0,0,0,0.6)' },
  overlayTop: { justifyContent: 'flex-start' },
  sheet: { backgroundColor: Colors.bg.card, borderRadius: 14, padding: 16, gap: 8, maxHeight: '100%' },
  title: { color: Colors.text.primary, fontSize: 17, fontWeight: '700' },
  form: { gap: 10, paddingVertical: 4 },
  label: { color: Colors.text.secondary, fontSize: 13, fontWeight: '600' },
  chips: { flexDirection: 'row', gap: 8 },
  chip: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.bg.input,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  chipOn: { borderColor: Colors.type.desirable, backgroundColor: '#1f3a28' },
  chipText: { color: Colors.text.light, fontSize: 14, fontWeight: '600' },
  chipTextOn: { color: Colors.text.primary },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    flex: 1,
    minWidth: 0,
    height: 42,
    backgroundColor: Colors.bg.input,
    color: Colors.text.primary,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 0,
    fontSize: 16,
  },
  suffix: { color: Colors.text.muted, fontSize: 13, flexShrink: 0, minWidth: 22 },
  list: { backgroundColor: Colors.bg.primary, borderRadius: 12, paddingHorizontal: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: Colors.border.light,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: Colors.type.desirable, borderColor: Colors.type.desirable },
  tick: { color: Colors.bg.black, fontSize: 14, fontWeight: '700' },
  rowMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  rowTextBox: { flex: 1, minWidth: 0 },
  rowText: { color: Colors.text.primary, fontSize: 14 },
  rowSub: { color: Colors.text.faint, fontSize: 11 },
  waitButton: { minHeight: 44, justifyContent: 'center', paddingLeft: 8, flexShrink: 0 },
  waitText: { color: Colors.text.muted, fontSize: 12, fontWeight: '700' },
  waitOwn: { color: Colors.type.neutral },
  expand: { gap: 8, paddingBottom: 12 },
  splitChip: { alignSelf: 'flex-start' },
  waitChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  waitChip: {
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: 10,
    justifyContent: 'center',
    backgroundColor: Colors.bg.input,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  waitRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  waitHint: { flex: 1, minWidth: 0, color: Colors.text.faint, fontSize: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  stepButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { color: Colors.text.primary, fontSize: 18, fontWeight: '600' },
  stepValue: { color: Colors.text.primary, fontSize: 15, fontWeight: '700', minWidth: 48, textAlign: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
});
