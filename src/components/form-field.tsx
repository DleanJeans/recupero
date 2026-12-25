import React from 'react';
import { type StyleProp, StyleSheet, type TextInputProps, View, type ViewStyle } from 'react-native';
import { Colors } from '../utils/colors';
import { Text, TextInput } from './text';

interface FormFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  style?: StyleProp<ViewStyle>;
}

/** A labelled text input in a sheet. */
export function FormField({ label, style, ...input }: FormFieldProps) {
  return (
    <View style={style}>
      <Text
        style={styles.label}
        numberOfLines={1}
      >
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={Colors.text.faint}
        returnKeyType="done"
        {...input}
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  label: { color: Colors.text.light, fontSize: 13, fontWeight: '600', marginBottom: 6 },
  input: {
    height: 48,
    minWidth: 0,
    borderRadius: 12,
    backgroundColor: Colors.bg.input,
    color: Colors.text.primary,
    paddingHorizontal: 14,
    paddingVertical: 0,
    fontSize: 16,
  },
});
