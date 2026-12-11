import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Colors } from '../utils/colors';
import { formatDateTimeLabel, fromDateTimeLocalValue, toDateTimeLocalValue } from '../utils/date-time-input-utils';
import { isTime24Hour } from '../utils/time-utils';
import { Text } from './text';

const OS = process.env.EXPO_OS;

interface DateTimeButtonProps {
  value: number;
  onChange: (timestamp: number) => void;
  accessibilityLabel: string;
}

/**
 * A date and clock time to tap and change: the Android date dialog then the time dialog, the compact
 * iOS picker, or the browser's own date-time input on the web.
 */
export function DateTimeButton({ value, onChange, accessibilityLabel }: DateTimeButtonProps) {
  if (OS === 'ios') {
    return (
      <DateTimePicker
        value={new Date(value)}
        mode="datetime"
        display="compact"
        onChange={(_, picked) => picked && onChange(picked.getTime())}
      />
    );
  }
  if (OS === 'web') {
    return React.createElement('input', {
      type: 'datetime-local',
      value: toDateTimeLocalValue(value),
      'aria-label': accessibilityLabel,
      onChange: (event: { target: { value: string } }) => {
        const ts = fromDateTimeLocalValue(event.target.value);
        if (ts != null) onChange(ts);
      },
      style: webInputStyle,
    });
  }
  const open = () =>
    DateTimePickerAndroid.open({
      value: new Date(value),
      mode: 'date',
      onChange: (event, pickedDate) => {
        if (event.type !== 'set' || !pickedDate) return;
        const day = new Date(value);
        day.setFullYear(pickedDate.getFullYear(), pickedDate.getMonth(), pickedDate.getDate());
        DateTimePickerAndroid.open({
          value: day,
          mode: 'time',
          is24Hour: isTime24Hour(),
          onChange: (timeEvent, pickedTime) => {
            if (timeEvent.type === 'set' && pickedTime)
              day.setHours(pickedTime.getHours(), pickedTime.getMinutes(), 0, 0);
            // Cancelling the time keeps the new date with the old time.
            onChange(day.getTime());
          },
        });
      },
    });
  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Text
        style={styles.text}
        numberOfLines={1}
      >
        {formatDateTimeLabel(value)}
      </Text>
    </Pressable>
  );
}

const webInputStyle = {
  background: Colors.bg.input,
  color: Colors.text.primary,
  border: 'none',
  borderRadius: 8,
  padding: '7px 10px',
  fontSize: 15,
  fontWeight: 700,
  fontFamily: 'GoogleSans-Bold, system-ui, sans-serif',
  colorScheme: 'dark',
};

const styles = StyleSheet.create({
  button: { backgroundColor: Colors.bg.input, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7 },
  pressed: { opacity: 0.7 },
  text: { color: Colors.text.primary, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
