import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import React from 'react';
import { Pressable, StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import { Colors } from '../utils/colors';
import { formatTime, isTime24Hour } from '../utils/time-utils';
import { Text } from './text';

const OS = process.env.EXPO_OS;

interface TimeOfDayButtonProps {
  value: number;
  /** Called with the picked clock time; the caller decides which day it falls on. */
  onPick: (hours: number, minutes: number) => void;
  accessibilityLabel: string;
  /** Text shown on the button (Android and web); defaults to the formatted time. */
  label?: string;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * A clock time to tap and change: the Android time dialog, the compact iOS picker, or the browser's own
 * time input on the web (the community picker draws nothing there).
 */
export function TimeOfDayButton({ value, onPick, accessibilityLabel, label, style, textStyle }: TimeOfDayButtonProps) {
  const date = new Date(value);
  if (OS === 'ios') {
    return (
      <DateTimePicker
        value={date}
        mode="time"
        display="compact"
        onChange={(_, picked) => picked && onPick(picked.getHours(), picked.getMinutes())}
      />
    );
  }
  if (OS === 'web') {
    return React.createElement('input', {
      type: 'time',
      value: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
      'aria-label': accessibilityLabel,
      onChange: (event: { target: { value: string } }) => {
        const [h, m] = event.target.value.split(':').map(Number);
        if (Number.isFinite(h) && Number.isFinite(m)) onPick(h, m);
      },
      style: webInputStyle,
    });
  }
  const open = () =>
    DateTimePickerAndroid.open({
      value: date,
      mode: 'time',
      is24Hour: isTime24Hour(),
      onChange: (event, picked) => {
        if (event.type === 'set' && picked) onPick(picked.getHours(), picked.getMinutes());
      },
    });
  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.button, style, pressed && styles.pressed]}
    >
      <Text
        style={[styles.text, textStyle]}
        numberOfLines={1}
      >
        {label ?? formatTime(value)}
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
