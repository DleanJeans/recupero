import React, { useRef } from 'react';
import { Platform, Pressable, type TextInput as RNTextInput, StyleSheet, View } from 'react-native';
import { Colors } from '../../utils/colors';
import { Text, TextInput } from '../text';

interface TapeFieldProps {
  /** Small label inside the box, e.g. "Chest" or "Left". */
  label: string;
  /** Short note at the label's right, e.g. "Ready" or "⏱ 6 h". */
  note?: string;
  noteWaiting?: boolean;
  value: string;
  /** Last time's value, shown grey. */
  placeholder: string;
  unit: string;
  onChange: (text: string) => void;
  /** Typed before its muscles recovered. */
  early?: boolean;
  autoFocus?: boolean;
  accessibilityLabel: string;
}

/** One tape measurement box: its label on top, the number and unit below, all inside the box. */
export function TapeField({
  label,
  note,
  noteWaiting,
  value,
  placeholder,
  unit,
  onChange,
  early,
  autoFocus,
  accessibilityLabel,
}: TapeFieldProps) {
  const input = useRef<RNTextInput>(null);
  return (
    <Pressable
      style={[styles.box, value !== '' && styles.typed, early && styles.early]}
      onPress={() => input.current?.focus()}
      accessibilityRole="none"
    >
      <View style={styles.labelRow}>
        <Text
          style={styles.label}
          numberOfLines={1}
        >
          {label}
        </Text>
        {note != null && (
          <Text
            style={[styles.note, noteWaiting && styles.noteWaiting]}
            numberOfLines={1}
          >
            {note}
          </Text>
        )}
      </View>
      <View style={styles.valueRow}>
        <TextInput
          ref={input}
          style={styles.input}
          value={value}
          onChangeText={onChange}
          keyboardType="decimal-pad"
          placeholder={placeholder}
          placeholderTextColor={Colors.text.dim}
          autoFocus={autoFocus}
          accessibilityLabel={accessibilityLabel}
        />
        <Text
          style={styles.unit}
          numberOfLines={1}
        >
          {unit}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    // flexBasis 0 keeps every box the same width; web would size it by the input's own width.
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    backgroundColor: Colors.bg.input,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingTop: 7,
    paddingBottom: 5,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  typed: { borderColor: Colors.border.light },
  early: { borderColor: '#8a6a17' },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  label: { color: Colors.text.faint, fontSize: 11, flexShrink: 1, minWidth: 0 },
  note: { color: Colors.type.desirable, fontSize: 11, fontWeight: '600', flexShrink: 0 },
  noteWaiting: { color: Colors.type.neutral },
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  input: {
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', width: 0 } as object) : null),
    flex: 1,
    minWidth: 0,
    height: 28,
    color: Colors.text.primary,
    fontSize: 16,
    fontWeight: '600',
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  unit: { color: Colors.text.muted, fontSize: 12, flexShrink: 0, minWidth: 18, textAlign: 'right' },
});
