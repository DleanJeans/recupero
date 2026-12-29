import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useCommitOnUnmount } from '../../hooks/use-commit-on-unmount';
import { useBehaviorStore } from '../../store/behavior-store';
import { useJournalStore } from '../../store/journal-store';
import { useSettingsStore } from '../../store/settings-store';
import { Colors } from '../../utils/colors';
import { exportJournal } from '../../utils/data-transfer';
import { normalizeJournalGoal } from '../../utils/journal-utils';
import { Text, TextInput } from '../text';

/** Words a day for the journal's second star, and its pages as a Markdown file. */
export function JournalSection() {
  const goal = useJournalStore(state => state.goal);
  const setGoal = useJournalStore(state => state.setGoal);
  const setJournalWordsGoal = useBehaviorStore(state => state.setJournalWordsGoal);
  const hidden = useSettingsStore(state => state.hidePrivate);
  const [text, setText] = useState<string>();

  const saveGoal = () => {
    if (text === undefined) return;
    const typed = Number(text);
    if (text.trim() !== '' && Number.isFinite(typed)) {
      const next = normalizeJournalGoal(typed);
      setGoal(next);
      setJournalWordsGoal(next);
    }
    setText(undefined);
  };
  useCommitOnUnmount(saveGoal);
  if (hidden) return null;

  const handleExport = async () => {
    const result = await exportJournal();
    if (!result.success) Alert.alert('Error', result.message);
  };

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>JOURNAL</Text>
      <View style={styles.row}>
        <Text
          style={styles.label}
          numberOfLines={1}
        >
          Words a day
        </Text>
        <TextInput
          style={styles.input}
          value={text ?? String(goal)}
          onChangeText={setText}
          onBlur={saveGoal}
          onSubmitEditing={saveGoal}
          keyboardType="number-pad"
          selectTextOnFocus
          accessibilityLabel="Journal words a day"
        />
      </View>
      <Pressable
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        onPress={handleExport}
        accessibilityRole="button"
      >
        <Text style={styles.label}>Export pages</Text>
        <Text style={styles.value}>Markdown file</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 24, marginHorizontal: 16, gap: 8 },
  sectionTitle: {
    color: Colors.text.faint,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginLeft: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 46,
    backgroundColor: Colors.bg.card,
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  pressed: { opacity: 0.7 },
  label: { flex: 1, color: Colors.text.secondary, fontSize: 15 },
  value: { color: Colors.text.muted, fontSize: 13 },
  input: {
    // A set width: a browser would stretch the field and wrap the label
    width: 76,
    color: Colors.text.primary,
    backgroundColor: Colors.bg.input,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 15,
    textAlign: 'right',
  },
});
