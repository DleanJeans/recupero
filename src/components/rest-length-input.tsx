import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../utils/colors';
import { parseRestInput, splitRestSeconds } from '../utils/rest-timer-utils';
import { Text, TextInput } from './text';

interface Props {
  /** Rest length in seconds. */
  value: number;
  onChange: (seconds: number) => void;
}

/** Type any rest length as minutes and seconds (5 s to 60 min) for the rest timer settings. */
export function RestLengthInput({ value, onChange }: Props) {
  const [minutes, setMinutes] = useState(() => splitRestSeconds(value).minutes);
  const [seconds, setSeconds] = useState(() => splitRestSeconds(value).seconds);

  // Follow outside changes (undo, another length picked) but not the partial text being typed.
  useEffect(() => {
    if (parseRestInput(minutes, seconds) !== value) {
      const next = splitRestSeconds(value);
      setMinutes(next.minutes);
      setSeconds(next.seconds);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const update = (nextMinutes: string, nextSeconds: string) => {
    setMinutes(nextMinutes);
    setSeconds(nextSeconds);
    const total = parseRestInput(nextMinutes, nextSeconds);
    if (total != null && total !== value) onChange(total);
  };

  return (
    <View style={styles.row}>
      <TextInput
        style={styles.input}
        value={minutes}
        onChangeText={text => update(text.replace(/[^0-9]/g, '').slice(0, 2), seconds)}
        keyboardType="number-pad"
        selectTextOnFocus
        accessibilityLabel="Rest minutes"
      />
      <Text
        style={styles.unit}
        numberOfLines={1}
      >
        min
      </Text>
      <TextInput
        style={styles.input}
        value={seconds}
        onChangeText={text => update(minutes, text.replace(/[^0-9]/g, '').slice(0, 2))}
        keyboardType="number-pad"
        selectTextOnFocus
        accessibilityLabel="Rest seconds"
      />
      <Text
        style={styles.unit}
        numberOfLines={1}
      >
        sec
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    width: 64,
    height: 42,
    borderRadius: 9,
    backgroundColor: Colors.bg.elevated,
    color: Colors.text.primary,
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
    paddingVertical: 0,
    fontVariant: ['tabular-nums'],
  },
  unit: { color: Colors.text.light, fontSize: 14, fontWeight: '600', flexShrink: 0, minWidth: 28 },
});
