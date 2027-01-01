import { Ionicons } from '@expo/vector-icons';
import { type NavigationProp, useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SheetDialog } from '../../../components/sheet-dialog';
import { Text, TextInput } from '../../../components/text';
import type { MatchedNameRow } from '../../../hooks/use-name-rows';
import { usePersonLabel } from '../../../hooks/use-person-labels';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useNameTrackingStore } from '../../../store/name-tracking-store';
import { usePeopleStore } from '../../../store/people-store';
import type { NameTarget } from '../../../types/name-tracking';
import type { RootStackParamList } from '../../../types/navigation';
import { matchesName } from '../../../utils/add-ties-utils';
import { Colors } from '../../../utils/colors';
import { ensureProjectSub, matchName } from '../../../utils/name-tracking-sync';
import { getProjectBehaviors, nameKey } from '../../../utils/name-tracking-utils';
import { getSubBehaviors } from '../../../utils/sub-behavior-utils';
import { MatchOption } from './match-option';

interface MatchNameSheetProps {
  row: Pick<MatchedNameRow, 'id' | 'kind' | 'name' | 'target'>;
  onClose: () => void;
  /** Also told what was picked, before the sheet closes. */
  onPicked?: (target: NameTarget | undefined) => void;
}

/** Picks what a name stands for: someone in People or a group for a chat, a sub-behavior of Claude for a project. */
export function MatchNameSheet({ row, onClose, onPicked }: MatchNameSheetProps) {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const people = usePeopleStore(state => state.people);
  const behaviors = useBehaviorStore(state => state.behaviors);
  const [query, setQuery] = useState('');
  const labelOf = usePersonLabel();
  const linked = useNameTrackingStore(state => [...state.links, ...state.ignored].some(link => link.id === row.id));

  const pick = (target: NameTarget | undefined) => {
    matchName(row, target).catch(error => console.warn('Matching a name failed', error));
    onPicked?.(target);
    onClose();
  };
  const pickSub = (name: string) => pick({ type: 'sub', subIds: ensureProjectSub(name) });

  const ignore = (
    <MatchOption
      icon="🚫"
      label="Ignored"
      hint={row.kind === 'chat' ? 'Never logged again' : 'Counts as Other'}
      selected={row.target?.type === 'ignored'}
      onPress={() => pick({ type: 'ignored' })}
    />
  );
  const unmatch = linked ? (
    <MatchOption
      icon="↩️"
      label="Undo this match"
      hint="Back to a new name"
      onPress={() => pick(undefined)}
    />
  ) : null;

  if (row.kind === 'project') {
    const tracking = getProjectBehaviors(behaviors);
    const all = tracking.flatMap(getSubBehaviors).filter(sub => sub.name.trim());
    const subs = all.filter((sub, index) => all.findIndex(item => nameKey(item.name) === nameKey(sub.name)) === index);
    // "App: Recupero" most likely means Recupero
    const likely = (name: string) => nameKey(row.name).includes(nameKey(name));
    subs.sort((a, b) => Number(likely(b.name)) - Number(likely(a.name)));
    const { target } = row;
    return (
      <SheetDialog
        title={row.name}
        onClose={onClose}
      >
        {tracking.length === 0 ? (
          <Text style={styles.empty}>
            No behaviour tracks Claude yet. Edit or add one, turn on Auto-track and pick the Claude app, then match
            this.
          </Text>
        ) : (
          <View style={styles.list}>
            {subs.map(sub => (
              <MatchOption
                key={sub.id}
                icon={sub.icon || '📁'}
                label={sub.name}
                hint="Claude sub-behaviour"
                selected={target?.type === 'sub' && target.subIds.includes(sub.id)}
                onPress={() => pickSub(sub.name)}
              />
            ))}
            {subs.some(sub => nameKey(sub.name) === nameKey(row.name)) ? null : (
              <MatchOption
                icon="➕"
                label="Add as a new sub-behaviour"
                hint={`Under ${tracking.map(behavior => behavior.name).join(' and ')}`}
                onPress={() => pickSub(row.name)}
              />
            )}
            {ignore}
            {unmatch}
          </View>
        )}
      </SheetDialog>
    );
  }

  const { target } = row;
  const found = people.filter(person => matchesName({ ...person, label: labelOf(person) }, query));
  return (
    <SheetDialog
      title={row.name}
      onClose={onClose}
    >
      <View style={styles.list}>
        {people.length ? (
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
              placeholder="Search people"
              placeholderTextColor={Colors.text.faint}
              autoCorrect={false}
            />
          </View>
        ) : null}
        {people.length && !found.length ? <Text style={styles.empty}>No one by that name.</Text> : null}
        {found.map(person => (
          <MatchOption
            key={person.id}
            icon={person.emoji}
            label={labelOf(person)}
            hint="In People"
            selected={target?.type === 'person' && target.personId === person.id}
            onPress={() => pick({ type: 'person', personId: person.id })}
          />
        ))}
        <MatchOption
          icon="➕"
          label="Add as a new person"
          hint="Opens the person form"
          onPress={() => {
            onClose();
            navigation.navigate('Person', { chatName: row.name });
          }}
        />
        <MatchOption
          icon="👥"
          label="Group"
          hint="Own row, no contact for its members"
          selected={target?.type === 'group'}
          onPress={() => pick({ type: 'group' })}
        />
        {ignore}
        {unmatch}
      </View>
    </SheetDialog>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.bg.input,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  input: { flex: 1, color: Colors.text.primary, fontSize: 15, paddingVertical: 10 },
  empty: { color: Colors.text.secondary, fontSize: 14, lineHeight: 20 },
});
