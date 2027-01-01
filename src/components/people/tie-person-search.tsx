import { Ionicons } from '@expo/vector-icons';
import React, { forwardRef } from 'react';
import { type TextInput as RNTextInput, StyleSheet, View } from 'react-native';
import { getNewNameKind, isSameName, type SearchPerson, searchPeople } from '../../utils/add-ties-utils';
import { Colors } from '../../utils/colors';
import { Text, TextInput } from '../text';
import { TieChip } from './tie-chip';

interface TiePersonSearchProps {
  query: string;
  onQueryChange: (query: string) => void;
  /** Who can be picked. */
  candidates: SearchPerson[];
  /** Already picked or otherwise taken, so a name like theirs is offered as another one. */
  takenNames: string[];
  /** How someone is already linked, shown beside their name. */
  linkOf: (personId: string) => string | undefined;
  placeholder: string;
  onPick: (person: SearchPerson) => void;
  /** Left out where only people already there can be picked. */
  onAddNew?: (name: string) => void;
}

/** Type to find someone, or to add them when they aren't there yet. */
export const TiePersonSearch = forwardRef<RNTextInput, TiePersonSearchProps>(function TiePersonSearch(
  { query, onQueryChange, candidates, takenNames, linkOf, placeholder, onPick, onAddNew },
  ref,
) {
  const name = query.trim();
  const hits = searchPeople(candidates, query, id => linkOf(id) != null);
  const shown = hits.slice(0, name ? MAX_HITS : MAX_UNTYPED);
  const more = hits.length - shown.length;
  const newKind = onAddNew
    ? getNewNameKind(name, [...candidates.map(person => person.name), ...takenNames])
    : undefined;

  const submit = () => {
    const exact = hits.find(person => isSameName(person.name, name));
    if (exact) onPick(exact);
    else if (!hits.length && newKind === 'new') onAddNew?.(name);
  };

  return (
    <>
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
          // Keeps the keyboard up, ready for the next name
          submitBehavior="submit"
          returnKeyType="done"
          onSubmitEditing={submit}
        />
      </View>
      <View style={styles.results}>
        {shown.map(person => (
          <TieChip
            key={person.id}
            label={person.label ?? person.name}
            extra={linkOf(person.id)}
            onPress={() => onPick(person)}
          />
        ))}
        {newKind ? (
          <TieChip
            label={newKind === 'another' ? `+ Add another “${name}”` : `+ Add new “${name}”`}
            add
            onPress={() => onAddNew?.(name)}
          />
        ) : null}
        {more > 0 ? <Text style={styles.more}>{`+${more} more, type to find`}</Text> : null}
      </View>
    </>
  );
});

const MAX_HITS = 8;
const MAX_UNTYPED = 9;

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.bg.input,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.dim,
    paddingHorizontal: 12,
  },
  input: { flex: 1, minWidth: 0, color: Colors.text.primary, fontSize: 16, paddingVertical: 11 },
  results: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  more: { color: Colors.text.muted, fontSize: 12 },
});
