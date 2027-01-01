import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { DurationInput, type DurationUnit } from '../../../components/duration-input';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import { formatHours, MS_PER_MINUTE } from '../../../utils/time-utils';

const UNITS: DurationUnit[] = ['minutes', 'hours'];

interface Props {
  /** Undefined = any length. */
  minMinutes?: number;
  onChange: (minMinutes: number | undefined) => void;
}

/** The shortest log that votes, e.g. nights of 7 hours or longer. Tap it to change it. */
export function VoterLengthField({ minMinutes, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [unit, setUnit] = useState<DurationUnit>(minMinutes == null || minMinutes % 60 === 0 ? 'hours' : 'minutes');
  return (
    <View style={styles.field}>
      <Pressable
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        onPress={() => setOpen(value => !value)}
        accessibilityRole="button"
        accessibilityLabel="Shortest log that counts"
        accessibilityState={{ expanded: open }}
      >
        <Ionicons
          name="time-outline"
          size={18}
          color={Colors.text.light}
        />
        <Text
          style={[styles.label, minMinutes != null && styles.labelSet]}
          numberOfLines={1}
        >
          {minMinutes == null
            ? 'Logs of any length'
            : `Only logs of ${formatHours(minMinutes * MS_PER_MINUTE)} or longer`}
        </Text>
        <Ionicons
          name={open ? 'chevron-up' : 'chevron-down'}
          size={16}
          color={Colors.text.light}
        />
      </Pressable>
      {open && (
        <>
          <DurationInput
            totalMinutes={minMinutes ?? 0}
            onChange={minutes => onChange(minutes > 0 ? minutes : undefined)}
            units={UNITS}
            preferredUnit={unit}
            onUnitChange={setUnit}
          />
          <Text style={styles.hint}>Sleep counts the time asleep. Leave it empty for any length.</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36, paddingHorizontal: 4 },
  pressed: { opacity: 0.7 },
  label: { flex: 1, color: Colors.text.light, fontSize: 14 },
  labelSet: { color: Colors.text.primary, fontWeight: '600' },
  hint: { color: Colors.text.light, fontSize: 13, paddingHorizontal: 4 },
});
