import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Colors } from '../../utils/colors';
import { setTimeOfDay } from '../../utils/sunlight-utils';
import { formatTime, isTime24Hour } from '../../utils/time-utils';
import { Text } from '../text';

// The web shares the Android dialog path (src/web/date-time-picker-shim.ts)
const USES_PICKER_DIALOG = process.env.EXPO_OS === 'android' || process.env.EXPO_OS === 'web';

interface SunlightTimeFieldProps {
  label: string;
  value: number;
  onChange: (ts: number) => void;
  /** Shown to the right of the time, on the same row (e.g. a button that uses it). */
  accessory?: ReactNode;
  /** Lift the time box off a card that already has the input colour. */
  raised?: boolean;
}

/** A clock time on the session's own day: the Android time dialog, or the compact picker elsewhere. */
export function SunlightTimeField({ label, value, onChange, accessory, raised }: SunlightTimeFieldProps) {
  const pick = (date: Date | undefined) => {
    if (date) onChange(setTimeOfDay(value, date.getHours(), date.getMinutes()));
  };
  const open = () =>
    DateTimePickerAndroid.open({
      value: new Date(value),
      mode: 'time',
      is24Hour: isTime24Hour(),
      onChange: (event, date) => {
        if (event.type === 'set') pick(date);
      },
    });

  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.right}>
        {USES_PICKER_DIALOG ? (
          <Pressable
            style={({ pressed }) => [styles.value, raised && styles.raised, pressed && styles.pressed]}
            onPress={open}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${formatTime(value)}`}
          >
            <Text style={styles.valueText}>{formatTime(value)}</Text>
          </Pressable>
        ) : (
          <DateTimePicker
            value={new Date(value)}
            mode="time"
            display="compact"
            onChange={(_, date) => pick(date)}
          />
        )}
        {accessory}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    color: Colors.text.secondary,
    fontSize: 14,
  },
  value: {
    backgroundColor: Colors.bg.input,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  raised: {
    backgroundColor: Colors.bg.elevated,
  },
  valueText: {
    color: Colors.text.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.7,
  },
});
