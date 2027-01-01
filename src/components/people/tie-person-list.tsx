import { Ionicons } from '@expo/vector-icons';
import React, { forwardRef } from 'react';
import { Pressable, type TextInput as RNTextInput, ScrollView, StyleSheet, View } from 'react-native';
import { getNewNameKind, pickOnEnter, type SearchPerson, searchPeople } from '../../utils/add-ties-utils';
import { Colors } from '../../utils/colors';
import { AppIcon } from '../app-icon';
import { Text, TextInput } from '../text';

interface TiePersonListProps {
  query: string;
  onQueryChange: (query: string) => void;
  /** Everyone who can be picked, the picked ones included. */
  candidates: SearchPerson[];
  pickedIds: ReadonlySet<string>;
  /** Names taken by someone not in the list, so one like it is offered as another. */
  takenNames: string[];
  /** How someone is already linked, shown beside their name. */
  linkOf: (personId: string) => string | undefined;
  placeholder: string;
  /** Picks the person, or takes them out again. */
  onPick: (person: SearchPerson) => void;
  /** Left out where only people already there can be picked. */
  onAddNew?: (name: string) => void;
}

/** The wide screen's people pane: a search box over everyone, one row each. Enter takes the first row. */
export const TiePersonList = forwardRef<RNTextInput, TiePersonListProps>(function TiePersonList(
  { query, onQueryChange, candidates, pickedIds, takenNames, linkOf, placeholder, onPick, onAddNew },
  ref,
) {
  const name = query.trim();
  const hits = searchPeople(candidates, query, id => linkOf(id) != null);
  const newKind = onAddNew
    ? getNewNameKind(name, [...candidates.map(person => person.name), ...takenNames])
    : undefined;
  const next = pickOnEnter(candidates, query, id => pickedIds.has(id));

  const submit = () => {
    if (next) onPick(next);
    else if (newKind === 'new') onAddNew?.(name);
  };

  return (
    <View style={styles.pane}>
      <View style={styles.search}>
        <Ionicons
          name="search-outline"
          size={17}
          color={Colors.text.faint}
        />
        <TextInput
          ref={ref}
          style={styles.input}
          value={query}
          onChangeText={onQueryChange}
          placeholder={placeholder}
          placeholderTextColor={Colors.text.faint}
          autoCapitalize="words"
          autoCorrect={false}
          autoFocus
          submitBehavior="submit"
          onSubmitEditing={submit}
        />
      </View>
      <ScrollView
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
      >
        {hits.map(person => {
          const on = pickedIds.has(person.id);
          const note = on ? 'Picked' : linkOf(person.id);
          return (
            <Pressable
              key={person.id}
              onPress={() => onPick(person)}
              style={[styles.row, person.id === next?.id && styles.rowNext, on && styles.rowOn]}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
            >
              <AppIcon
                value={person.emoji}
                size={18}
                boxSize={28}
                imageRadius={14}
              />
              <Text
                style={styles.name}
                numberOfLines={1}
              >
                {person.label ?? person.name}
              </Text>
              {note ? (
                <Text
                  style={styles.note}
                  numberOfLines={1}
                >
                  {note}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
        {newKind ? (
          <Pressable
            onPress={() => onAddNew?.(name)}
            style={[styles.row, !next && newKind === 'new' && styles.rowNext]}
            accessibilityRole="button"
          >
            <Ionicons
              name="add"
              size={20}
              color={Colors.cue.location}
              style={styles.addIcon}
            />
            <Text
              style={styles.add}
              numberOfLines={1}
            >
              {newKind === 'another' ? `Add another “${name}”` : `Add new “${name}”`}
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  pane: { flex: 1 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    margin: 12,
    backgroundColor: Colors.bg.input,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border.dim,
    paddingHorizontal: 12,
  },
  input: { flex: 1, minWidth: 0, color: Colors.text.primary, fontSize: 15, paddingVertical: 10 },
  list: { paddingHorizontal: 8, paddingBottom: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 9,
    paddingHorizontal: 8,
    paddingVertical: 7,
  },
  rowNext: { backgroundColor: Colors.bg.input },
  rowOn: { backgroundColor: Colors.bg.elevated },
  name: { flex: 1, color: Colors.text.primary, fontSize: 14 },
  note: { color: Colors.text.muted, fontSize: 12, maxWidth: '45%' },
  addIcon: { width: 28, textAlign: 'center' },
  add: { flex: 1, color: Colors.cue.location, fontSize: 14, fontWeight: '600' },
});
