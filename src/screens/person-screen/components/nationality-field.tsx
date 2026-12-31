import React, { useMemo } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { TieChip } from '../../../components/people/tie-chip';
import { Text, TextInput } from '../../../components/text';
import { NATIONALITIES } from '../../../data/nationalities';
import { usePeopleStore } from '../../../store/people-store';
import { Colors } from '../../../utils/colors';
import { suggestNationalities } from '../../../utils/person-life-utils';

interface NationalityFieldProps {
  value: string;
  onChange: (value: string) => void;
}

/** Typed freely, with the ones your people already have one tap away. */
export function NationalityField({ value, onChange }: NationalityFieldProps) {
  const people = usePeopleStore(state => state.people);
  const suggestions = useMemo(() => suggestNationalities(value, people, NATIONALITIES), [value, people]);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>NATIONALITY</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChange}
        placeholder="e.g. Vietnamese"
        placeholderTextColor={Colors.text.faint}
        autoCapitalize="words"
        autoCorrect={false}
        accessibilityLabel="Nationality"
      />
      {suggestions.length ? (
        <View style={styles.wrap}>
          {suggestions.map(name => (
            <TieChip
              key={name}
              label={name}
              onPress={() => {
                Keyboard.dismiss();
                onChange(name);
              }}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { color: Colors.text.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  input: {
    backgroundColor: Colors.bg.input,
    color: Colors.text.primary,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
