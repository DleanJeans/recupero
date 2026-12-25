import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../utils/colors';
import { Button } from './button';
import { Text } from './text';

interface StepperProps {
  /** What it changes, for screen readers. */
  label: string;
  value: string;
  onStep: (direction: 1 | -1) => void;
  atMin?: boolean;
}

/** "− 5 g +" */
export function Stepper({ label, value, onStep, atMin }: StepperProps) {
  return (
    <View style={styles.row}>
      <Button
        variant="icon"
        style={styles.button}
        disabled={atMin}
        onPress={() => onStep(-1)}
        accessibilityLabel={`Less, ${label}`}
      >
        <Ionicons
          name="remove"
          size={20}
          color={Colors.text.primary}
        />
      </Button>
      <Text
        style={styles.value}
        numberOfLines={1}
      >
        {value}
      </Text>
      <Button
        variant="icon"
        style={styles.button}
        onPress={() => onStep(1)}
        accessibilityLabel={`More, ${label}`}
      >
        <Ionicons
          name="add"
          size={20}
          color={Colors.text.primary}
        />
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0 },
  button: { backgroundColor: Colors.bg.elevated, borderRadius: 10 },
  value: { minWidth: 74, textAlign: 'center', color: Colors.text.primary, fontSize: 14, fontWeight: '700' },
});
