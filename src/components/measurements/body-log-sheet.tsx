import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardVisible } from '../../hooks/use-keyboard-visible';
import { useRecoveryContext } from '../../hooks/use-recovery-context';
import { useMeasurementsStore } from '../../store/measurements-store';
import type { MeasurementEntry } from '../../types/measurement';
import { trackEvent } from '../../utils/analytics';
import { Colors } from '../../utils/colors';
import {
  displayUnit,
  fromDisplay,
  getEnabledDefs,
  getLatest,
  getSeries,
  LEFT_SUFFIX,
  parseMeasurementInput,
  stepWeight,
  toDisplay,
  WEIGHT_ID,
} from '../../utils/measurement-utils';
import { describeEarlyWarning, formatTimeLeft, getReadiness, type Readiness } from '../../utils/muscle-utils';
import { AppModal } from '../app-modal';
import { Button } from '../button';
import { DateTimeButton } from '../date-time-button';
import { Text, TextInput } from '../text';

interface BodyLogSheetProps {
  /** Edit this entry; without it a new one is logged now. */
  entry?: MeasurementEntry;
  /** Opened from one measurement's screen: weight starts empty unless that measurement is weight. */
  focusId?: string;
  onClose: () => void;
}

function shownText(value: number | undefined, unit: 'kg' | 'cm' | '%', units: 'metric' | 'imperial'): string {
  return value == null ? '' : toDisplay(value, unit, units).toFixed(1);
}

/** Logs a weigh-in and any tape measurements, or edits one entry. Docks to the top while the keyboard shows. */
export function BodyLogSheet({ entry, focusId, onClose }: BodyLogSheetProps) {
  const insets = useSafeAreaInsets();
  const keyboardUp = useKeyboardVisible();
  const entries = useMeasurementsStore(state => state.entries);
  const enabledIds = useMeasurementsStore(state => state.enabledIds);
  const customDefs = useMeasurementsStore(state => state.customDefs);
  const splitIds = useMeasurementsStore(state => state.splitIds);
  const units = useMeasurementsStore(state => state.units);
  const setSplitIds = useMeasurementsStore(state => state.setSplitIds);
  const addEntry = useMeasurementsStore(state => state.addEntry);
  const updateEntry = useMeasurementsStore(state => state.updateEntry);
  const removeEntry = useMeasurementsStore(state => state.removeEntry);

  const defs = useMemo(() => {
    const enabled = getEnabledDefs(enabledIds, customDefs, splitIds);
    // An edited entry shows every value it has, even of a measurement switched off since.
    const extra = entry
      ? getEnabledDefs(Object.keys(entry.values), customDefs, splitIds).filter(
          def => !enabled.some(e => e.id === def.id),
        )
      : [];
    return [...enabled, ...extra];
  }, [enabledIds, customDefs, splitIds, entry]);
  const lastValues = useMemo(() => {
    const result: Record<string, number | undefined> = {};
    for (const def of [{ id: WEIGHT_ID }, ...defs]) result[def.id] = getLatest(getSeries(entries, def.id))?.value;
    return result;
  }, [entries, defs]);

  const [ts, setTs] = useState(entry?.ts ?? Date.now());
  const startWeight = entry
    ? entry.values[WEIGHT_ID]
    : focusId && focusId !== WEIGHT_ID
      ? undefined
      : lastValues[WEIGHT_ID];
  const [weight, setWeight] = useState(shownText(startWeight, 'kg', units));
  const [tape, setTape] = useState<Record<string, string>>(() => {
    const result: Record<string, string> = {};
    for (const def of defs) result[def.id] = shownText(entry?.values[def.id], def.unit, units);
    return result;
  });

  const weightKg = (() => {
    const value = parseMeasurementInput(weight);
    return value == null ? undefined : fromDisplay(value, 'kg', units);
  })();
  const values: Record<string, number | undefined> = { [WEIGHT_ID]: weightKg };
  for (const def of defs) {
    const value = parseMeasurementInput(tape[def.id] ?? '');
    values[def.id] = value == null ? undefined : fromDisplay(value, def.unit, units);
  }
  const hasValue = Object.values(values).some(value => value != null);

  // Readiness at the entry's time: a reading before its muscles recovered is saved as early.
  const { ctx: recovery, active: recoveryOn } = useRecoveryContext();
  const readiness: Record<string, Readiness> = {};
  if (recoveryOn) for (const def of defs) readiness[def.id] = getReadiness(def, recovery, ts);
  const earlyTyped = defs.filter(def => values[def.id] != null && readiness[def.id]?.ready === false);
  const earlyWarning = describeEarlyWarning(
    earlyTyped.map(def => ({ name: def.name, readiness: readiness[def.id] })),
    ts,
  );

  const step = (delta: number) => {
    const base = weightKg ?? lastValues[WEIGHT_ID];
    if (base == null) return;
    setWeight(shownText(stepWeight(base, delta, units), 'kg', units));
  };

  const save = () => {
    if (entry) updateEntry(entry.id, ts, values);
    else {
      addEntry(ts, values);
      trackEvent('measurement_added');
    }
    onClose();
  };

  const confirmDelete = () => {
    if (!entry) return;
    Alert.alert('Delete this entry?', 'Its weight and measurements are removed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          removeEntry(entry.id);
          onClose();
        },
      },
    ]);
  };

  const toggleSplit = (baseId: string) =>
    setSplitIds(splitIds.includes(baseId) ? splitIds.filter(id => id !== baseId) : [...splitIds, baseId]);

  const weightUnit = displayUnit('kg', units);

  return (
    <AppModal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close"
        />
        <View
          style={[
            styles.sheet,
            styles.sheetTop,
            { paddingTop: 14 + insets.top },
            keyboardUp ? styles.sheetKeyboard : { paddingBottom: 16 + insets.bottom },
          ]}
        >
          <View style={styles.titleRow}>
            <Text style={styles.title}>{entry ? 'Edit entry' : 'Log body'}</Text>
            <DateTimeButton
              value={ts}
              onChange={setTs}
              accessibilityLabel="When"
            />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.form}
          >
            <View style={styles.weightRow}>
              <Button
                variant="icon"
                onPress={() => step(-0.1)}
                accessibilityLabel={`Weight down 0.1 ${weightUnit}`}
                style={styles.stepButton}
              >
                <Text style={styles.stepText}>−</Text>
              </Button>
              <View style={styles.weightBox}>
                <TextInput
                  style={styles.weightInput}
                  value={weight}
                  onChangeText={setWeight}
                  keyboardType="decimal-pad"
                  placeholder={shownText(lastValues[WEIGHT_ID], 'kg', units) || 'Weight'}
                  placeholderTextColor={Colors.text.dim}
                  selectTextOnFocus
                  accessibilityLabel="Weight"
                />
                <Text style={styles.weightUnit}>{weightUnit}</Text>
              </View>
              <Button
                variant="icon"
                onPress={() => step(0.1)}
                accessibilityLabel={`Weight up 0.1 ${weightUnit}`}
                style={styles.stepButton}
              >
                <Text style={styles.stepText}>+</Text>
              </Button>
            </View>
            {!entry && (
              <Text style={styles.hint}>
                {lastValues[WEIGHT_ID] != null
                  ? `Starts at your last weight. − and + move 0.1 ${weightUnit}, or tap the number to type.`
                  : 'Type your weight. Next time it starts here.'}
              </Text>
            )}
            {defs.length > 0 && <Text style={styles.label}>Tape measurements (optional)</Text>}
            <View style={styles.grid}>
              {defs.map(def => {
                const ready = readiness[def.id];
                const early = values[def.id] != null && ready?.ready === false;
                return (
                  <View
                    key={def.id}
                    style={styles.field}
                  >
                    <View style={styles.fieldLabelRow}>
                      <Text
                        style={styles.fieldLabel}
                        numberOfLines={1}
                      >
                        {def.name}
                      </Text>
                      {ready?.tracked && (
                        <Text
                          style={[styles.readyText, !ready.ready && styles.waitText]}
                          numberOfLines={1}
                        >
                          {ready.ready || ready.readyAt == null ? 'Ready' : `⏱ ${formatTimeLeft(ready.readyAt - ts)}`}
                        </Text>
                      )}
                    </View>
                    <View style={styles.inputRow}>
                      <TextInput
                        style={[styles.input, early && styles.inputEarly]}
                        value={tape[def.id] ?? ''}
                        onChangeText={text => setTape(prev => ({ ...prev, [def.id]: text }))}
                        keyboardType="decimal-pad"
                        placeholder={shownText(lastValues[def.id], def.unit, units)}
                        placeholderTextColor={Colors.text.dim}
                        autoFocus={focusId === def.id}
                        accessibilityLabel={def.name}
                      />
                      <Text
                        style={styles.suffix}
                        numberOfLines={1}
                      >
                        {displayUnit(def.unit, units)}
                      </Text>
                    </View>
                    {(def.canSplitSides || (def.baseId && def.id.endsWith(LEFT_SUFFIX))) && (
                      <Pressable
                        onPress={() => toggleSplit(def.baseId ?? def.id)}
                        hitSlop={6}
                        accessibilityRole="button"
                      >
                        <Text
                          style={styles.splitLink}
                          numberOfLines={1}
                        >
                          {def.baseId ? 'Merge left and right' : 'Split left and right'}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                );
              })}
            </View>
            {earlyWarning && <Text style={styles.warn}>{earlyWarning}</Text>}
            {defs.length > 0 && !entry && (
              <Text style={styles.hint}>
                Grey numbers are last time's and aren't saved. Only what you type is logged.
              </Text>
            )}
          </ScrollView>
          <View style={styles.actions}>
            {entry && (
              <Button
                variant="danger"
                onPress={confirmDelete}
              >
                Delete
              </Button>
            )}
            <View style={styles.spacer} />
            <Button onPress={onClose}>Cancel</Button>
            <Button
              variant="primary"
              disabled={!hasValue}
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
  overlay: { flex: 1, justifyContent: 'flex-start', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: Colors.bg.card,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 10,
    maxHeight: '90%',
  },
  sheetTop: {
    borderRadius: 0,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    maxHeight: '90%',
  },
  sheetKeyboard: { maxHeight: '58%', paddingBottom: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { color: Colors.text.primary, fontSize: 17, fontWeight: '700' },
  form: { gap: 10, paddingBottom: 4 },
  weightRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { color: Colors.text.primary, fontSize: 24, fontWeight: '600' },
  weightBox: {
    flex: 1,
    minWidth: 0,
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.bg.input,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.dark,
  },
  weightInput: {
    minWidth: 80,
    color: Colors.text.primary,
    fontSize: 32,
    fontWeight: '700',
    textAlign: 'center',
    paddingVertical: 0,
  },
  weightUnit: { color: Colors.text.muted, fontSize: 15, flexShrink: 0 },
  hint: { color: Colors.text.faint, fontSize: 12, lineHeight: 17 },
  label: { color: Colors.text.secondary, fontSize: 13, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  field: { width: '48%', flexGrow: 1, gap: 4 },
  fieldLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  fieldLabel: { color: Colors.text.muted, fontSize: 12, flexShrink: 1, minWidth: 0 },
  splitLink: { color: Colors.type.neutral, fontSize: 12, fontWeight: '600' },
  readyText: { color: Colors.type.desirable, fontSize: 11, fontWeight: '600', flexShrink: 0 },
  waitText: { color: Colors.type.neutral },
  inputEarly: { borderWidth: 1, borderColor: '#8a6a17' },
  warn: {
    color: '#f5d58a',
    backgroundColor: '#2a2410',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    lineHeight: 17,
  },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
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
    fontWeight: '600',
  },
  suffix: { color: Colors.text.muted, fontSize: 13, flexShrink: 0, minWidth: 22 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  spacer: { flex: 1 },
});
