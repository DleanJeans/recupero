import React from 'react';
import { StyleSheet } from 'react-native';
import { Colors } from '../../utils/colors';
import { TextInput } from '../text';

interface OwnWordsInputProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
}

/** A two-line box for an answer that isn't among the ones to tap. */
export function OwnWordsInput({ value, onChangeText, placeholder }: OwnWordsInputProps) {
  return (
    <TextInput
      style={styles.input}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor="#a0a0a0"
      accessibilityLabel={placeholder}
      maxLength={300}
      multiline
    />
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 72,
    borderRadius: 14,
    backgroundColor: Colors.bg.input,
    color: Colors.text.primary,
    fontSize: 16,
    lineHeight: 22,
    paddingHorizontal: 14,
    paddingVertical: 12,
    textAlignVertical: 'top',
  },
});
