import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { type TextInput as RNTextInput, StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { Text, TextInput } from '../../../components/text';
import type { TypedDate } from '../../../hooks/use-typed-date';
import { Colors } from '../../../utils/colors';
import { openDateTimePicker } from '../../../utils/date-time-picker';
import { MIN_PROFILE_YEAR, parseBirthday, toBirthday } from '../../../utils/people-utils';

interface DateFieldProps {
  label: string;
  /** Heading of the picker. */
  title: string;
  typed: TypedDate;
  stored: string;
  /** The day the picker opens on while the field is empty. */
  start: Date;
  onChange: (date: string) => void;
  invalid?: boolean;
  inputRef?: React.Ref<RNTextInput>;
}

/** A profile date: typed in the date format from Settings, or picked on a calendar. The year can be left out. */
export function DateField({ label, title, typed, stored, start, onChange, invalid, inputRef }: DateFieldProps) {
  const wrong = invalid || !typed.valid;
  const pick = () => {
    const parsed = parseBirthday(stored);
    openDateTimePicker({
      mode: 'date',
      title,
      wheels: true,
      value: parsed ? new Date(parsed.year ?? start.getFullYear(), parsed.month - 1, parsed.day) : start,
      minimumDate: new Date(MIN_PROFILE_YEAR, 0, 1),
      maximumDate: new Date(),
      onPick: date => {
        onChange(toBirthday(date));
        typed.reset();
      },
    });
  };
  return (
    <View style={styles.field}>
      <Text style={[styles.label, wrong && styles.invalid]}>{label}</Text>
      <View style={styles.row}>
        <TextInput
          ref={inputRef}
          style={[styles.input, wrong && styles.invalidInput]}
          value={typed.text}
          onChangeText={typed.type}
          placeholder={typed.placeholder}
          placeholderTextColor={Colors.text.faint}
          keyboardType="number-pad"
          accessibilityLabel={title}
        />
        <Button
          variant="icon"
          onPress={pick}
          accessibilityLabel={`Open calendar for ${title.toLowerCase()}`}
        >
          <Ionicons
            name="calendar-outline"
            size={22}
            color={Colors.text.secondary}
          />
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 4 },
  label: { color: Colors.text.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  invalid: { color: Colors.type.undesirable },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    flex: 1,
    // A web input has a width of its own, which ran past the narrow panel beside the Map
    minWidth: 0,
    backgroundColor: Colors.bg.input,
    color: Colors.text.primary,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  invalidInput: { borderWidth: 1, borderColor: Colors.type.undesirable },
});
