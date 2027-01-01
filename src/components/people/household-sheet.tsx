import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { usePersonLabel } from '../../hooks/use-person-labels';
import { useCuesStore } from '../../store/cues-store';
import { usePeopleStore } from '../../store/people-store';
import { matchesName } from '../../utils/add-ties-utils';
import { Colors } from '../../utils/colors';
import { describeMoves, sortHouseholdChoices } from '../../utils/household-utils';
import { ME_ID } from '../../utils/people-map-utils';
import { getSelfEmoji } from '../../utils/self-utils';
import { AppIcon } from '../app-icon';
import { Button } from '../button';
import { SheetDialog } from '../sheet-dialog';
import { Text, TextInput } from '../text';

/** With more people than this a search box helps. */
const SEARCH_FROM = 12;

interface HouseholdSheetProps {
  placeId: string;
  /** The person whose page opened this. They live here already, and their own page saves that, so they aren't listed. */
  exceptId?: string;
  onClose: () => void;
}

/** Pick everyone who lives at a place, all at once. */
export function HouseholdSheet({ placeId, exceptId, onClose }: HouseholdSheetProps) {
  const places = useCuesStore(state => state.places);
  const people = usePeopleStore(state => state.people);
  const ties = usePeopleStore(state => state.ties);
  const self = usePeopleStore(state => state.selfProfile[0]);
  const setHousehold = usePeopleStore(state => state.setHousehold);
  const labelOf = usePersonLabel();
  const [query, setQuery] = useState('');
  const place = places.find(item => item.id === placeId);
  // Sorted once, so people don't jump around while you pick
  const [choices] = useState(() => [
    { id: ME_ID, name: 'You', label: 'You', emoji: getSelfEmoji(self), placeId: self?.placeId },
    ...sortHouseholdChoices(people, ties, placeId, exceptId ? [exceptId] : []).map(person => ({
      ...person,
      label: labelOf(person),
    })),
  ]);
  const listed = choices.filter(person => person.id !== exceptId);
  const [pickedIds, setPickedIds] = useState(
    () => new Set(choices.filter(person => person.placeId === placeId).map(person => person.id)),
  );
  const toggle = (personId: string) =>
    setPickedIds(current => {
      const next = new Set(current);
      if (!next.delete(personId)) next.add(personId);
      return next;
    });
  const shown = query.trim() ? listed.filter(person => matchesName(person, query)) : listed;
  const picked = listed.filter(person => pickedIds.has(person.id));
  const moves = describeMoves(picked, placeId, places);

  const save = () => {
    setHousehold(placeId, new Map(listed.map(person => [person.id, pickedIds.has(person.id)])));
    onClose();
  };

  return (
    <SheetDialog
      title={exceptId ? 'Who else lives here' : 'Who lives here'}
      hint={`${place?.name ?? 'This place'} becomes the home of everyone you pick.`}
      onClose={onClose}
    >
      {listed.length > SEARCH_FROM ? (
        <View style={styles.search}>
          <Ionicons
            name="search-outline"
            size={17}
            color={Colors.text.faint}
          />
          <TextInput
            style={styles.input}
            value={query}
            onChangeText={setQuery}
            placeholder="Find someone"
            placeholderTextColor={Colors.text.faint}
            autoCorrect={false}
          />
        </View>
      ) : null}
      <View style={styles.chips}>
        {shown.map(person => {
          const on = pickedIds.has(person.id);
          return (
            <Pressable
              key={person.id}
              onPress={() => toggle(person.id)}
              style={[styles.chip, on && styles.chipOn]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
            >
              <AppIcon
                value={person.emoji}
                size={14}
                boxSize={16}
                imageRadius={8}
              />
              <Text
                style={[styles.chipText, on && styles.chipTextOn]}
                numberOfLines={1}
              >
                {person.label}
              </Text>
            </Pressable>
          );
        })}
        {shown.length === 0 ? <Text style={styles.note}>Nobody by that name.</Text> : null}
      </View>
      {moves ? <Text style={styles.note}>{moves}</Text> : null}
      <Button
        variant="primary"
        onPress={save}
      >
        {picked.length ? `Save · ${picked.length} ${picked.length === 1 ? 'person' : 'people'}` : 'Save'}
      </Button>
    </SheetDialog>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.bg.input,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  input: { flex: 1, minWidth: 0, color: Colors.text.primary, fontSize: 16, paddingVertical: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: '100%',
    borderWidth: 1,
    borderColor: Colors.border.default,
    backgroundColor: Colors.bg.input,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipOn: { backgroundColor: Colors.text.primary, borderColor: Colors.text.primary },
  chipText: { flexShrink: 1, color: Colors.text.secondary, fontSize: 13, fontWeight: '600' },
  chipTextOn: { color: Colors.bg.black },
  note: { color: Colors.text.muted, fontSize: 13 },
});
