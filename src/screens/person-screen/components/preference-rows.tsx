import { Ionicons } from '@expo/vector-icons';
import React, { useImperativeHandle, useRef, useState } from 'react';
import { Platform, Pressable, type TextInput as RNTextInput, StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { SheetDialog } from '../../../components/sheet-dialog';
import { Text, TextInput } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import {
  formatPreferences,
  PREFERENCE_TAGS,
  type PreferenceRow,
  type PreferenceTag,
  parsePreferences,
} from '../../../utils/preference-utils';

const TAG_COLORS: Record<PreferenceTag, string> = {
  Note: Colors.text.secondary,
  Like: Colors.type.desirable,
  Dislike: Colors.type.undesirable,
  Gift: Colors.type.category,
  Allergy: Colors.type.neutral,
};

/** A web text area is two lines tall by default: this one grows with its text, as on the phone. */
const WEB_GROWS = Platform.OS === 'web' ? ({ fieldSizing: 'content' } as object) : null;

interface PreferenceRowsProps {
  /** The person's preferences text when the page opened. */
  value: string;
  onChange: (preferences: string) => void;
  ref?: React.Ref<PreferenceRowsHandle>;
}

export interface PreferenceRowsHandle {
  /** Puts the keyboard in an empty row, adding one if there is none. */
  fill: () => void;
}

type KeyedRow = PreferenceRow & { key: number };

/** Likes, gift ideas and so on, one labelled row each. */
export function PreferenceRows({ value, onChange, ref }: PreferenceRowsProps) {
  const inputs = useRef(new Map<number, RNTextInput | null>());
  const nextKey = useRef(0);
  const [rows, setRows] = useState<KeyedRow[]>(() =>
    parsePreferences(value).map(row => ({ ...row, key: nextKey.current++ })),
  );
  const [labelling, setLabelling] = useState<number>();
  /** The row just added, which takes the keyboard. */
  const [added, setAdded] = useState<number>();

  const update = (next: KeyedRow[]) => {
    setRows(next);
    onChange(formatPreferences(next));
  };
  const patch = (key: number, changes: Partial<PreferenceRow>) =>
    update(rows.map(row => (row.key === key ? { ...row, ...changes } : row)));
  const add = (tag: PreferenceTag) => {
    const key = nextKey.current++;
    setAdded(key);
    update([...rows, { tag, text: '', key }]);
  };
  useImperativeHandle(ref, () => ({
    fill: () => {
      const empty = rows.find(row => !row.text.trim());
      if (empty) inputs.current.get(empty.key)?.focus();
      else add('Note');
    },
  }));

  return (
    <View style={styles.field}>
      <Text style={styles.label}>PREFERENCES</Text>
      {rows.map(row => (
        <View
          key={row.key}
          style={styles.row}
        >
          <Pressable
            style={({ pressed }) => [styles.tag, pressed && styles.pressed]}
            onPress={() => setLabelling(row.key)}
            accessibilityRole="button"
            accessibilityLabel={`Label: ${row.tag}`}
          >
            <Text
              style={[styles.tagText, { color: TAG_COLORS[row.tag] }]}
              numberOfLines={1}
            >
              {row.tag}
            </Text>
          </Pressable>
          <TextInput
            ref={input => {
              inputs.current.set(row.key, input);
            }}
            style={[styles.input, WEB_GROWS]}
            value={row.text}
            onChangeText={text => patch(row.key, { text })}
            placeholder="Iced coffee, a gift idea…"
            placeholderTextColor={Colors.text.faint}
            autoFocus={row.key === added}
            multiline
            numberOfLines={Platform.OS === 'web' ? 1 : undefined}
            submitBehavior="submit"
            onSubmitEditing={() => add(row.tag)}
          />
          <Button
            variant="icon"
            onPress={() => update(rows.filter(item => item.key !== row.key))}
            accessibilityLabel="Remove row"
          >
            <Ionicons
              name="close"
              size={20}
              color={Colors.text.muted}
            />
          </Button>
        </View>
      ))}
      <Button onPress={() => add('Note')}>+ Add</Button>
      {labelling != null ? (
        <SheetDialog
          title="Label"
          onClose={() => setLabelling(undefined)}
        >
          {PREFERENCE_TAGS.map(tag => (
            <Pressable
              key={tag}
              style={({ pressed }) => [styles.choice, pressed && styles.pressed]}
              onPress={() => {
                patch(labelling, { tag });
                setLabelling(undefined);
              }}
              accessibilityRole="button"
            >
              <Text style={[styles.choiceText, { color: TAG_COLORS[tag] }]}>{tag}</Text>
            </Pressable>
          ))}
        </SheetDialog>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { color: Colors.text.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tag: {
    width: 68,
    alignItems: 'center',
    backgroundColor: Colors.bg.elevated,
    borderRadius: 8,
    paddingVertical: 7,
  },
  tagText: { fontSize: 12, fontWeight: '700' },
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
  choiceText: { fontSize: 16, fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
