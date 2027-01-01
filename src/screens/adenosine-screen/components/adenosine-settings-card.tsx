import React, { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { Text } from '../../../components/text';
import { useAdenosineStore } from '../../../store/adenosine-store';
import { useHealthStore } from '../../../store/health-store';
import {
  ADENOSINE_CLEAR_CHOICES,
  ADENOSINE_LOOKBACK_CHOICES,
  ADENOSINE_MAX_HOURS_CHOICES,
  type AdenosineModel,
  DEFAULT_ADENOSINE_SETTINGS,
  formatAdenosineHours,
  NAP_MAX_HOURS,
} from '../../../utils/adenosine-utils';
import { Colors } from '../../../utils/colors';
import { importOlderHealthSleeps } from '../../../utils/google-health-sync';
import { formatLookback } from '../../../utils/lookback-ruler-utils';
import { AdenosineLookbackRuler } from './adenosine-lookback-ruler';

/** The Adenosine settings: buildup model, max, sleep clearing, look-back and toggles. */
interface AdenosineSettingsCardProps {
  /** What the look-back window read, shown under its choices. */
  dataNote: string;
  /** Called with a change that plays the graph's lines from the left: the buildup model or a look-back chip. */
  onPlayGraph: () => void;
}

export function AdenosineSettingsCard({ dataNote, onPlayGraph }: AdenosineSettingsCardProps) {
  const { model, maxHours, clearPerHour, lookbackDays, countNaps, useAsleepTime, enabled, update } =
    useAdenosineStore();
  const curve = model === 'curve';
  const canImport = useHealthStore(state => state.tokens != null && state.sleepBehaviorId != null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<string>();
  const lookbackLabel = formatLookback(lookbackDays);
  // A chip tap moves the ruler even when its value is already the saved one (the ruler is still gliding).
  const [chipTaps, setChipTaps] = useState(0);
  const pickModel = (next: AdenosineModel) => {
    if (next === model) return;
    onPlayGraph();
    update({ model: next });
  };
  const importOlder = async () => {
    setImporting(true);
    setImportResult(undefined);
    const result = await importOlderHealthSleeps(lookbackDays);
    setImporting(false);
    setImportResult(
      'error' in result
        ? result.error
        : result.added > 0
          ? `Added ${result.added} sleep${result.added === 1 ? '' : 's'} from Fitbit.`
          : 'Fitbit had no older sleeps to add.',
    );
  };

  return (
    <View style={styles.card}>
      <Text style={styles.settingLabel}>Buildup follows</Text>
      <View style={styles.choices}>
        <Choice
          label="Straight line"
          active={!curve}
          onPress={() => pickModel('linear')}
        />
        <Choice
          label="Research curve"
          active={curve}
          onPress={() => pickModel('curve')}
        />
      </View>
      <Text style={styles.settingLabel}>Red (max) at</Text>
      <View style={styles.choices}>
        {ADENOSINE_MAX_HOURS_CHOICES.map(value => (
          <Choice
            key={value}
            label={formatAdenosineHours(value)}
            active={value === maxHours}
            // On the curve the full night you picked stays; the line keeps its hours cleared per hour asleep.
            onPress={() =>
              update({ maxHours: value, ...(curve && { clearPerHour: (value * clearPerHour) / maxHours }) })
            }
          />
        ))}
      </View>
      <Text style={styles.settingLabel}>{curve ? 'Full night (clears the max)' : 'Cleared per hour of sleep'}</Text>
      <View style={styles.choices}>
        {ADENOSINE_CLEAR_CHOICES.map(value => {
          // Curve chips are full nights (the hours a 16h max gives), whatever the max is now.
          const ratio = curve ? (maxHours * value) / DEFAULT_ADENOSINE_SETTINGS.maxHours : value;
          return (
            <Choice
              key={value}
              label={formatAdenosineHours(curve ? maxHours / ratio : value)}
              active={Math.abs(ratio - clearPerHour) < 0.001}
              onPress={() => update({ clearPerHour: ratio })}
            />
          );
        })}
      </View>
      <AdenosineLookbackRuler
        days={lookbackDays}
        resetKey={chipTaps}
        onChange={days => update({ lookbackDays: days })}
      />
      <View style={styles.choices}>
        {ADENOSINE_LOOKBACK_CHOICES.map(choice => (
          <Choice
            key={choice.days}
            label={choice.label}
            active={choice.days === lookbackDays}
            onPress={() => {
              setChipTaps(taps => taps + 1);
              if (choice.days !== lookbackDays) onPlayGraph();
              update({ lookbackDays: choice.days });
            }}
          />
        ))}
      </View>
      <Text style={styles.note}>{dataNote}</Text>
      {canImport && (
        <Pressable
          style={({ pressed }) => [styles.importButton, (pressed || importing) && styles.pressed]}
          onPress={importOlder}
          disabled={importing}
          accessibilityRole="button"
        >
          <Text
            style={styles.importText}
            numberOfLines={1}
          >
            {importing ? 'Importing from Fitbit…' : `Import Fitbit sleep from the last ${lookbackLabel}`}
          </Text>
        </Pressable>
      )}
      {importResult != null && <Text style={styles.note}>{importResult}</Text>}
      <ToggleRow
        label={`Naps clear it too (sleeps under ${NAP_MAX_HOURS}h)`}
        value={countNaps}
        onChange={value => update({ countNaps: value })}
      />
      <ToggleRow
        label="Use Fitbit time asleep, not time in bed"
        value={useAsleepTime}
        onChange={value => update({ useAsleepTime: value })}
      />
      <ToggleRow
        label="Show the bar in Needs"
        value={enabled}
        onChange={value => update({ enabled: value })}
      />
    </View>
  );
}

function Choice({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.choice, active && styles.choiceActive, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
    >
      <Text
        style={[styles.choiceText, active && styles.choiceTextActive]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <View style={styles.toggleRow}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: Colors.status.success }}
        thumbColor={Colors.text.primary}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    padding: 12,
    gap: 6,
  },
  settingLabel: { color: Colors.text.secondary, fontSize: 14, marginTop: 4 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  choice: {
    minWidth: 52,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 17,
    backgroundColor: Colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceActive: { backgroundColor: Colors.status.info },
  choiceText: { color: Colors.text.light, fontSize: 13, fontWeight: '700' },
  choiceTextActive: { color: Colors.text.primary },
  pressed: { opacity: 0.7 },
  importButton: {
    alignSelf: 'flex-start',
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    backgroundColor: Colors.bg.input,
    justifyContent: 'center',
  },
  importText: { color: '#93c5fd', fontSize: 13, fontWeight: '700' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 2 },
  toggleLabel: { color: Colors.text.secondary, fontSize: 14, flex: 1 },
  note: { color: Colors.text.muted, fontSize: 12, lineHeight: 17 },
});
