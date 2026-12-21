import React, { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardVisible } from '../../hooks/use-keyboard-visible';
import { useRecoveryContext } from '../../hooks/use-recovery-context';
import { useMeasurementsStore } from '../../store/measurements-store';
import type { MeasurementDef, MeasurementEntry } from '../../types/measurement';
import { trackEvent } from '../../utils/analytics';
import { Colors } from '../../utils/colors';
import {
  displayUnit,
  fromDisplay,
  getBothSidesDefs,
  getEnabledDefs,
  getLatest,
  getMeasurementDefs,
  getSeries,
  groupTapeSections,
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
import { TapeField } from './tape-field';

interface BodyLogSheetProps {
  /** Edit this entry; without it a new one is logged now. */
  entry?: MeasurementEntry;
  /** Opened from one measurement's screen: the sheet shows only that measurement (both sides of an arm or leg). */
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
  const units = useMeasurementsStore(state => state.units);
  const addEntry = useMeasurementsStore(state => state.addEntry);
  const updateEntry = useMeasurementsStore(state => state.updateEntry);
  const removeEntry = useMeasurementsStore(state => state.removeEntry);

  // From one measurement's screen (not when editing): only that body part.
  const focusBase = !entry && focusId ? focusId.replace(/:[lr]$/, '') : undefined;
  const weightOnly = focusBase === WEIGHT_ID;
  const tapeOnly = focusBase != null && !weightOnly;

  const defs = useMemo(() => {
    if (weightOnly) return [];
    if (tapeOnly) return getMeasurementDefs(customDefs).filter(def => def.id === focusBase || def.baseId === focusBase);
    const enabled = getEnabledDefs(enabledIds, customDefs);
    // An edited entry shows every value it has, even of a measurement switched off since or one saved before
    // arms and legs were left and right.
    const keys = entry ? Object.keys(entry.values) : [];
    const extra = [...getEnabledDefs(keys, customDefs), ...getBothSidesDefs(keys, customDefs)].filter(
      def => !enabled.some(e => e.id === def.id),
    );
    return [...enabled, ...extra];
  }, [enabledIds, customDefs, entry, focusBase, weightOnly, tapeOnly]);
  const sections = useMemo(() => groupTapeSections(defs), [defs]);
  const focusName = tapeOnly ? (defs[0]?.name.replace(/, (left|right)$/, '') ?? undefined) : undefined;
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

  const weightUnit = displayUnit('kg', units);

  const readyNote = (def: MeasurementDef): string | undefined => {
    const ready = readiness[def.id];
    if (!ready?.tracked) return undefined;
    return ready.ready || ready.readyAt == null ? 'Ready' : `⏱ ${formatTimeLeft(ready.readyAt - ts)}`;
  };

  const fieldProps = (def: MeasurementDef) => ({
    value: tape[def.id] ?? '',
    placeholder: shownText(lastValues[def.id], def.unit, units),
    unit: displayUnit(def.unit, units),
    onChange: (text: string) => setTape(prev => ({ ...prev, [def.id]: text })),
    early: values[def.id] != null && readiness[def.id]?.ready === false,
    autoFocus: focusId === def.id || focusId === def.baseId,
    accessibilityLabel: def.name,
  });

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
            <Text
              style={styles.title}
              numberOfLines={1}
            >
              {entry ? 'Edit entry' : tapeOnly && focusName ? `Log ${focusName.toLowerCase()}` : 'Log body'}
            </Text>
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
            {!tapeOnly && (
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
            )}
            {!entry && !tapeOnly && (
              <Text style={styles.hint}>
                {lastValues[WEIGHT_ID] != null
                  ? `Starts at your last weight. − and + move 0.1 ${weightUnit}, or tap the number to type.`
                  : 'Type your weight. Next time it starts here.'}
              </Text>
            )}
            {defs.length > 0 && !tapeOnly && <Text style={styles.label}>Tape measurements (optional)</Text>}
            {sections.map(section => (
              <View
                key={section.title}
                style={styles.section}
              >
                {!tapeOnly && <Text style={styles.sectionTitle}>{section.title}</Text>}
                {section.rows.map(row =>
                  row.kind === 'sides' ? (
                    <View
                      key={row.key}
                      style={styles.sidesBlock}
                    >
                      <View style={styles.sidesHeader}>
                        <Text
                          style={styles.sidesName}
                          numberOfLines={1}
                        >
                          {row.name}
                        </Text>
                        {readyNote(row.left) && (
                          <Text
                            style={[styles.readyText, readiness[row.left.id]?.ready === false && styles.waitText]}
                            numberOfLines={1}
                          >
                            {readyNote(row.left)}
                          </Text>
                        )}
                      </View>
                      <View style={styles.row}>
                        {[row.left, row.right].map(def => (
                          <View
                            key={def.id}
                            style={styles.cell}
                          >
                            <TapeField
                              label={def.id === row.left.id ? 'Left' : 'Right'}
                              {...fieldProps(def)}
                            />
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : (
                    <View
                      key={row.key}
                      style={styles.row}
                    >
                      {row.defs.map(def => (
                        <View
                          key={def.id}
                          style={styles.cell}
                        >
                          <TapeField
                            label={def.name}
                            note={readyNote(def)}
                            noteWaiting={readiness[def.id]?.ready === false}
                            {...fieldProps(def)}
                          />
                        </View>
                      ))}
                      {row.defs.length === 1 && <View style={styles.cell} />}
                    </View>
                  ),
                )}
              </View>
            ))}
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

/** Browsers draw a focus ring on inputs; the boxes already show focus. */
const NO_WEB_OUTLINE = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {};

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
    ...NO_WEB_OUTLINE,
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
  readyText: { color: Colors.type.desirable, fontSize: 11, fontWeight: '600', flexShrink: 0 },
  waitText: { color: Colors.type.neutral },
  warn: {
    color: '#f5d58a',
    backgroundColor: '#2a2410',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    lineHeight: 17,
  },
  section: { gap: 8 },
  sectionTitle: {
    color: Colors.text.faint,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    paddingTop: 4,
  },
  row: { flexDirection: 'row', gap: 8 },
  // Equal-width cells (flexBasis 0), also for a box alone on its row.
  cell: { flex: 1, flexBasis: 0, minWidth: 0 },
  sidesBlock: { gap: 4 },
  sidesHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  sidesName: { color: Colors.text.muted, fontSize: 12, fontWeight: '600', flexShrink: 1, minWidth: 0 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  spacer: { flex: 1 },
});
