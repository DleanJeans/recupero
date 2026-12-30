import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import type { TextInput as RNTextInput } from 'react-native';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { SheetDialog } from '../../../components/sheet-dialog';
import { Text, TextInput } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import { canPickContact, type PickedContact, pickContact } from '../../../utils/contact-picker';

interface PhoneFieldProps {
  value: string;
  onChange: (phone: string) => void;
  inputRef?: React.Ref<RNTextInput>;
}

/** A phone number: typed, or taken from the phone's contacts. */
export function PhoneField({ value, onChange, inputRef }: PhoneFieldProps) {
  const [choosing, setChoosing] = useState<PickedContact>();

  const pick = async () => {
    try {
      const result = await pickContact();
      if (result.status === 'outdated') {
        Alert.alert('Update the app first', 'Picking from contacts needs the newest version of the app.');
      } else if (result.status === 'denied') {
        Alert.alert('Contacts are off', 'Allow contacts for Recupero to pick a number, or type it.', [
          { text: 'Cancel', style: 'cancel' },
          ...(result.canAskAgain ? [] : [{ text: 'Open settings', onPress: () => Linking.openSettings() }]),
        ]);
      } else if (result.status === 'picked') {
        const { numbers, name } = result.contact;
        if (numbers.length > 1) setChoosing(result.contact);
        else if (numbers.length === 1) onChange(numbers[0]);
        else Alert.alert('No number', `${name || 'That contact'} has no phone number.`);
      }
    } catch {
      Alert.alert('Contacts unavailable', "Couldn't open your contacts. You can type the number.");
    }
  };

  return (
    <View style={styles.field}>
      <Text style={styles.label}>Phone</Text>
      <View style={styles.row}>
        <TextInput
          ref={inputRef}
          style={styles.input}
          value={value}
          onChangeText={onChange}
          placeholder="+84 912 345 678"
          placeholderTextColor={Colors.text.faint}
          keyboardType="phone-pad"
          autoCorrect={false}
        />
        {canPickContact() ? (
          <Button
            variant="icon"
            onPress={pick}
            accessibilityLabel="Pick from contacts"
          >
            <Ionicons
              name="person-circle-outline"
              size={24}
              color={Colors.text.secondary}
            />
          </Button>
        ) : null}
      </View>
      {choosing ? (
        <SheetDialog
          title={choosing.name || 'Which number?'}
          onClose={() => setChoosing(undefined)}
        >
          {choosing.numbers.map(number => (
            <Pressable
              key={number}
              style={({ pressed }) => [styles.choice, pressed && styles.pressed]}
              onPress={() => {
                onChange(number);
                setChoosing(undefined);
              }}
              accessibilityRole="button"
            >
              <Text style={styles.number}>{number}</Text>
            </Pressable>
          ))}
        </SheetDialog>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 4 },
  label: { color: Colors.text.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    flex: 1,
    backgroundColor: Colors.bg.input,
    color: Colors.text.primary,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  choice: { backgroundColor: Colors.bg.input, borderRadius: 10, padding: 12 },
  pressed: { opacity: 0.6 },
  number: { color: Colors.text.primary, fontSize: 16 },
});
