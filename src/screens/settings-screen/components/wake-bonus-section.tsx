import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useWakeBonusStore } from '../../../store/wake-bonus-store';
import { Colors } from '../../../utils/colors';
import { WAKE_PLATEAU_CHOICES, WAKE_TARGET_SLEEP_CHOICES } from '../../../utils/wake-bonus-utils';

interface ChipsProps {
  values: readonly number[];
  value: number;
  onChange: (value: number) => void;
  disabled: boolean;
}

/** One row of hour choices. */
function HourChips({ values, value, onChange, disabled }: ChipsProps) {
  return (
    <View style={[styles.chips, disabled && styles.disabled]}>
      {values.map(hours => {
        const active = hours === value;
        return (
          <Pressable
            key={hours}
            style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
            onPress={() => onChange(hours)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ selected: active, disabled }}
          >
            <Text
              style={[styles.chipText, active && styles.chipTextActive]}
              numberOfLines={1}
            >
              {hours}h
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Wake-up XP bonus: on/off, how long the full ×2 lasts, and the sleep that restores it. */
export function WakeBonusSection() {
  const enabled = useWakeBonusStore(s => s.enabled);
  const plateauHours = useWakeBonusStore(s => s.plateauHours);
  const targetSleepHours = useWakeBonusStore(s => s.targetSleepHours);
  const update = useWakeBonusStore(s => s.update);

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>WAKE-UP BONUS</Text>
      <View style={styles.card}>
        <Pressable
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          onPress={() => update({ enabled: !enabled })}
          accessibilityRole="switch"
          accessibilityState={{ checked: enabled }}
        >
          <View style={styles.labels}>
            <Text style={styles.label}>Wake-up XP bonus</Text>
            <Text style={styles.hint}>×2 XP after waking, fading as you stay up. Past logs count too.</Text>
          </View>
          <View style={[styles.toggle, enabled && styles.toggleOn]}>
            <View style={[styles.thumb, enabled && styles.thumbOn]} />
          </View>
        </Pressable>
        <Text style={styles.label}>Full ×2 for</Text>
        <HourChips
          values={WAKE_PLATEAU_CHOICES}
          value={plateauHours}
          onChange={value => update({ plateauHours: value })}
          disabled={!enabled}
        />
        <Text style={styles.label}>Target sleep</Text>
        <HourChips
          values={WAKE_TARGET_SLEEP_CHOICES}
          value={targetSleepHours}
          onChange={value => update({ targetSleepHours: value })}
          disabled={!enabled}
        />
        <Text style={styles.hint}>
          Sleep this long to start at ×2; each hour short counts as an hour already awake.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 24, marginHorizontal: 16 },
  sectionTitle: {
    color: Colors.text.faint,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: { backgroundColor: Colors.bg.card, borderRadius: 8, padding: 12, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center' },
  labels: { flex: 1, gap: 2, marginRight: 12 },
  label: { color: Colors.text.secondary, fontSize: 15 },
  hint: { color: Colors.text.faint, fontSize: 12 },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
  toggle: {
    width: 44,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.bg.elevated,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  toggleOn: { backgroundColor: Colors.status.success },
  thumb: { width: 22, height: 22, borderRadius: 11, backgroundColor: Colors.text.muted },
  thumbOn: { backgroundColor: Colors.text.primary, alignSelf: 'flex-end' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    minWidth: 52,
    height: 34,
    paddingHorizontal: 8,
    borderRadius: 9,
    backgroundColor: Colors.bg.elevated,
    // Always 1 px (only the colour changes): removing a border on Android RN 0.86 can blank the view.
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: '#13314f', borderColor: '#2c6aa0' },
  chipText: { color: Colors.text.lightest, fontWeight: '700', fontSize: 13, fontVariant: ['tabular-nums'] },
  chipTextActive: { color: '#8cc8ff' },
});
