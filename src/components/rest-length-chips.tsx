import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Colors } from '../utils/colors';
import { formatRestClock, REST_LENGTH_CHOICES } from '../utils/rest-timer-utils';
import { Text } from './text';

interface Props {
  value: number | undefined;
  onChange: (seconds: number) => void;
  disabled?: boolean;
}

/** One row of rest lengths (0:45 … 5:00) for the rest timer settings. */
export function RestLengthChips({ value, onChange, disabled = false }: Props) {
  return (
    <View style={[styles.row, disabled && styles.disabled]}>
      {REST_LENGTH_CHOICES.map(seconds => {
        const active = seconds === value;
        return (
          <Pressable
            key={seconds}
            style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
            onPress={() => onChange(seconds)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ selected: active, disabled }}
            accessibilityLabel={`Rest ${formatRestClock(seconds)}`}
          >
            <Text
              style={[styles.text, active && styles.textActive]}
              numberOfLines={1}
            >
              {formatRestClock(seconds)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  disabled: { opacity: 0.4 },
  chip: {
    flex: 1,
    minWidth: 0,
    height: 36,
    borderRadius: 9,
    backgroundColor: Colors.bg.elevated,
    // Always 1 px (only the colour changes): removing a border on Android RN 0.86 can blank the view.
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: '#13314f', borderColor: '#2c6aa0' },
  pressed: { opacity: 0.7 },
  text: { color: Colors.text.lightest, fontWeight: '700', fontSize: 13, fontVariant: ['tabular-nums'] },
  textActive: { color: '#8cc8ff' },
});
