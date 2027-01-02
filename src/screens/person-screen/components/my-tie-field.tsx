import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { CheckboxRow } from '../../../components/checkbox-row';
import { AddTieDetails } from '../../../components/people/add-tie-details';
import { TieChip } from '../../../components/people/tie-chip';
import { Text } from '../../../components/text';
import { usePersonLabel } from '../../../hooks/use-person-labels';
import { usePeopleStore } from '../../../store/people-store';
import {
  formFromTie,
  getImpliedTies,
  getMyRelations,
  isImpliedOn,
  type MyTieEdit,
  NEW_TIE,
  toggleRelation,
} from '../../../utils/add-ties-utils';
import { Colors } from '../../../utils/colors';
import { findTie, findTies, ME_ID, RELATION_CHOICES, RELATION_LABELS } from '../../../utils/people-map-utils';
import { getDeducedTies } from '../../../utils/tie-deduction-utils';

interface MyTieFieldProps {
  /** Left out for someone not saved yet. */
  personId?: string;
  name: string;
  value: MyTieEdit;
  onChange: (value: MyTieEdit) => void;
}

/** How they are related to you (more than one can be), saved with the form. Open for someone new, folded once saved. */
export function MyTieField({ personId, name, value, onChange }: MyTieFieldProps) {
  const ties = usePeopleStore(state => state.ties);
  const people = usePeopleStore(state => state.people);
  const [open, setOpen] = useState(!personId);
  const tie = personId ? findTies(ties, ME_ID, personId)[0] : undefined;
  const current = personId ? getMyRelations(personId, ties) : [];
  const shown = value.relations ?? current;
  const labelOf = usePersonLabel();
  const nameOf = (id: string) => {
    const person = people.find(one => one.id === id);
    return person ? labelOf(person) : 'Someone';
  };
  const implied = shown
    .filter(relation => !current.includes(relation))
    .flatMap(relation => getImpliedTies(ME_ID, relation, ties, nameOf))
    .filter(item =>
      item.pairs(personId ?? '').some(pair => pair.aId !== pair.bId && !findTie(ties, pair.aId, pair.bId)),
    );
  // Not set, but the other ties say it: named in the header, and nothing is picked for you
  const deduced = personId && value.relations == null ? getDeducedTies(ties).get(ME_ID)?.get(personId) : undefined;
  const summary = shown.length
    ? shown.map(relation => RELATION_LABELS[relation].toUpperCase()).join(', ')
    : deduced
      ? `${RELATION_LABELS[deduced].toUpperCase()} (FROM TIES)`
      : '';

  return (
    <View style={styles.field}>
      <Pressable
        style={styles.header}
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
      >
        <Text
          style={styles.label}
          numberOfLines={1}
        >
          {`RELATED TO YOU${summary ? ` · ${summary}` : ''}`}
        </Text>
        <Ionicons
          name={open ? 'chevron-up' : 'chevron-down'}
          size={16}
          color={Colors.text.muted}
        />
      </Pressable>
      {open ? (
        <>
          <View style={styles.wrap}>
            {RELATION_CHOICES.map(relation => (
              <TieChip
                key={relation}
                label={RELATION_LABELS[relation]}
                on={shown.includes(relation)}
                onPress={() => {
                  Keyboard.dismiss();
                  onChange(toggleRelation(value, current, relation));
                }}
              />
            ))}
          </View>
          {implied.map(item => {
            const on = isImpliedOn(item, value.implied, !!tie);
            return (
              <CheckboxRow
                key={item.id}
                label={item.label}
                checked={on}
                onToggle={() => onChange({ ...value, implied: { ...value.implied, [item.id]: !on } })}
              />
            );
          })}
          {shown.length ? (
            <AddTieDetails
              choices={value.choices}
              onChange={patch => onChange({ ...value, choices: { ...value.choices, ...patch } })}
              base={tie ? formFromTie(tie, ME_ID) : NEW_TIE}
              withMe
              from="You"
              to={name || 'them'}
            />
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  label: { flexShrink: 1, color: Colors.text.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
