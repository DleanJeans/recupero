import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardVisible } from '../../hooks/use-keyboard-visible';
import { useMeasurementsStore } from '../../store/measurements-store';
import type { BodyUnits, WeightGoalDirection } from '../../types/measurement';
import { Colors } from '../../utils/colors';
import {
  displayUnit,
  fromDisplay,
  getMeasurementDefs,
  parseMeasurementInput,
  toDisplay,
  WEIGHT_ID,
} from '../../utils/measurement-utils';
import { AppModal } from '../app-modal';
import { Button } from '../button';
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

  const changeUnits = (next: BodyUnits) => {
    // Keep the typed goal meaning the same weight.
    const value = parseMeasurementInput(goal);
    if (value != null) setGoal(toDisplay(fromDisplay(value, 'kg', units), 'kg', next).toFixed(1));
    setUnits(next);
  };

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
    store.setEnabledIds(defs.map(def => def.id).filter(id => enabled.includes(id)));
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
            <Text style={styles.label}>Measurements to track</Text>
            <View style={styles.list}>
              {defs.map(def => {
                const on = enabled.includes(def.id);
                return (
                  <Pressable
                    key={def.id}
                    style={styles.row}
                    onPress={() => toggle(def.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                  >
                    <View style={[styles.box, on && styles.boxOn]}>{on && <Text style={styles.tick}>✓</Text>}</View>
                    <Text
                      style={styles.rowText}
                      numberOfLines={1}
                    >
                      {def.name}
                    </Text>
                  </Pressable>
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
  rowText: { flex: 1, color: Colors.text.primary, fontSize: 14 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
});
