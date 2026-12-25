import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../utils/colors';
import { parseDecimalInput } from '../utils/metadata-calculation-utils';
import { Button } from './button';
import { Text, TextInput } from './text';

interface AmountStepperProps {
  label: string;
  value: number;
  unit?: string;
  step: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}

/** A labelled number with - and + buttons that can also be typed. */
export function AmountStepper({
  label,
  value,
  unit,
  step,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  onChange,
}: AmountStepperProps) {
  /** What is being typed; undefined shows the value. */
  const [text, setText] = useState<string>();
  const set = (next: number) => onChange(Math.round(Math.min(max, Math.max(min, next)) * 100) / 100);
  const press = (delta: number) => {
    setText(undefined);
    set(value + delta);
  };
  /** Applied when typing ends, so half-typed numbers never count. */
  const commit = () => {
    const typed = text != null ? parseDecimalInput(text) : undefined;
    setText(undefined);
    if (typed != null) set(typed);
  };
  return (
    <View style={styles.row}>
      <Text
        style={styles.label}
        numberOfLines={1}
      >
        {label}
      </Text>
      <View style={styles.box}>
        <Button
          variant="icon"
          onPress={() => press(-step)}
          disabled={value <= min}
          accessibilityLabel={`${label}: less`}
        >
          <Ionicons
            name="remove"
            size={20}
            color={Colors.text.secondary}
          />
        </Button>
        <TextInput
          style={styles.input}
          value={text ?? String(Math.round(value * 100) / 100)}
          onChangeText={setText}
          onBlur={commit}
          onSubmitEditing={commit}
          keyboardType="decimal-pad"
          selectTextOnFocus
          accessibilityLabel={label}
        />
        {unit ? (
          <Text
            style={styles.unit}
            numberOfLines={1}
          >
            {unit}
          </Text>
        ) : null}
        <Button
          variant="icon"
          onPress={() => press(step)}
          disabled={value >= max}
          accessibilityLabel={`${label}: more`}
        >
          <Ionicons
            name="add"
            size={20}
            color={Colors.text.secondary}
          />
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  label: { flex: 1, color: Colors.text.secondary, fontSize: 15 },
  box: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.bg.input, borderRadius: 12 },
  input: {
    width: 62,
    height: 44,
    padding: 0,
    color: Colors.text.primary,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'right',
  },
  unit: { minWidth: 26, paddingLeft: 4, color: Colors.text.muted, fontSize: 13, flexShrink: 0 },
});
