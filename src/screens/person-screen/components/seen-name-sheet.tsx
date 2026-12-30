import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppUsage } from '../../../../modules/app-usage';
import { Button } from '../../../components/button';
import { SheetDialog } from '../../../components/sheet-dialog';
import { Text, TextInput } from '../../../components/text';
import { Colors } from '../../../utils/colors';

export interface SeenChoice {
  value: string;
  detail: string;
}

interface SeenNameSheetProps {
  title: string;
  choices: SeenChoice[];
  emptyText: string;
  onPick: (value: string) => void;
  onClose: () => void;
}

/** A searchable list of names or numbers read on this phone. */
export function SeenNameSheet({ title, choices, emptyText, onPick, onClose }: SeenNameSheetProps) {
  const [search, setSearch] = useState('');
  const wanted = search.trim().toLowerCase();
  const shown = choices.filter(choice => `${choice.value} ${choice.detail}`.toLowerCase().includes(wanted));
  const needsAccess = AppUsage?.isMediaWatchEnabled?.() === false;

  return (
    <SheetDialog
      title={title}
      onClose={onClose}
    >
      {choices.length > 0 ? (
        <TextInput
          style={styles.search}
          value={search}
          onChangeText={setSearch}
          placeholder="Search"
          placeholderTextColor={Colors.text.faint}
          autoCorrect={false}
        />
      ) : null}
      <View style={styles.list}>
        {shown.map(choice => (
          <Pressable
            key={choice.value}
            style={({ pressed }) => [styles.choice, pressed && styles.pressed]}
            onPress={() => onPick(choice.value)}
            accessibilityRole="button"
          >
            <Text style={styles.value}>{choice.value}</Text>
            <Text style={styles.detail}>{choice.detail}</Text>
          </Pressable>
        ))}
      </View>
      {shown.length === 0 ? <Text style={styles.empty}>{choices.length ? 'No matches.' : emptyText}</Text> : null}
      {choices.length === 0 && needsAccess ? (
        <Button onPress={() => AppUsage?.openNotificationListenerSettings?.()}>Turn on Notification access</Button>
      ) : null}
    </SheetDialog>
  );
}

const styles = StyleSheet.create({
  search: {
    backgroundColor: Colors.bg.input,
    color: Colors.text.primary,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  list: { gap: 6 },
  choice: { backgroundColor: Colors.bg.input, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, gap: 2 },
  value: { color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  detail: { color: Colors.text.muted, fontSize: 12 },
  empty: { color: Colors.text.muted, fontSize: 13, lineHeight: 19 },
  pressed: { opacity: 0.6 },
});
