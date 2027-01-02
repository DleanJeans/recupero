import React, { useMemo, useState } from 'react';
import { ScrollView, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { PersonTieRows } from '../../../components/people/person-tie-rows';
import { TieChip } from '../../../components/people/tie-chip';
import { TieEditorSheet } from '../../../components/people/tie-editor-sheet';
import { SegmentedControl } from '../../../components/segmented-control';
import { Text } from '../../../components/text';
import { useMinuteTick } from '../../../hooks/use-minute-tick';
import { usePersonLabel } from '../../../hooks/use-person-labels';
import { useIsWide } from '../../../hooks/use-wide-layout';
import { usePeopleStore } from '../../../store/people-store';
import { Colors } from '../../../utils/colors';
import { ME_ID, type RelationChoice } from '../../../utils/people-map-utils';
import {
  getOtherFamilyRows,
  getRelationChips,
  getTieRows,
  getTieSides,
  getUnplacedIds,
  type RelationChip,
  sortTieRows,
} from '../../../utils/tie-list-utils';

const EVERYONE = 'all';

interface PersonTiesProps {
  personId: string;
  /** Keeps the list as wide as the rest of the profile on a wide screen. */
  column?: StyleProp<ViewStyle>;
}

/**
 * The Ties tab of a profile: who this person is linked to, closest relations first, narrowed by relation and, on your
 * own, by a parent's side. Your own lists your whole family tree. Saved as soon as a tie changes.
 */
export function PersonTies({ personId, column }: PersonTiesProps) {
  const ties = usePeopleStore(state => state.ties);
  const people = usePeopleStore(state => state.people);
  const groups = usePeopleStore(state => state.groups);
  const contacts = usePeopleStore(state => state.contacts);
  const now = useMinuteTick();
  const labelOf = usePersonLabel();
  const wide = useIsWide();
  const [pickedSide, setSide] = useState(EVERYONE);
  const [pickedChip, setChip] = useState<RelationChip['id']>('all');
  const [editing, setEditing] = useState<{ tieId?: string; bId: string; suggest?: RelationChoice } | null>(null);
  const isMe = personId === ME_ID;

  const nameOf = (id: string) => {
    const person = people.find(one => one.id === id);
    return person ? labelOf(person) : 'Someone';
  };
  const rows = useMemo(() => {
    const personIds = new Set(people.map(person => person.id));
    const list = getTieRows(personId, ties, personIds, contacts, now);
    if (personId === ME_ID) list.push(...getOtherFamilyRows(list, groups, ties, personIds, contacts, now));
    const names = new Map(people.map(person => [person.id, person.name]));
    return sortTieRows(list, id => names.get(id) ?? '');
  }, [personId, ties, people, groups, contacts, now]);
  const sides = useMemo(
    () => (isMe ? getTieSides(ties).filter(side => people.some(person => person.id === side.parentId)) : []),
    [isMe, ties, people],
  );

  const side = sides.find(item => item.parentId === pickedSide);
  const sideRows = side ? rows.filter(row => side.memberIds.has(row.otherId)) : rows;
  const chips = getRelationChips(sideRows);
  // The side picked since may have nobody of that relation
  const chip = chips.some(item => item.id === pickedChip) ? pickedChip : 'all';
  const shown = chip === 'all' ? sideRows : sideRows.filter(row => row.relation === chip);
  const unplaced = side ? getUnplacedIds(rows, sides).map(nameOf) : [];
  const unplacedNames =
    unplaced.length > 4 ? `${unplaced.slice(0, 3).join(', ')} and ${unplaced.length - 3} more` : unplaced.join(', ');

  return (
    <View style={styles.tab}>
      {rows.length ? (
        <View style={[styles.filters, column]}>
          {sides.length ? (
            <View style={styles.sides}>
              <SegmentedControl
                options={[
                  { id: EVERYONE, label: 'Everyone' },
                  ...sides.map(item => ({ id: item.parentId, label: `${nameOf(item.parentId)}'s side` })),
                ]}
                value={side?.parentId ?? EVERYONE}
                onChange={setSide}
              />
            </View>
          ) : null}
          {/* A mouse can't drag a row sideways, so a wide window wraps the chips instead */}
          <ScrollView
            horizontal={!wide}
            showsHorizontalScrollIndicator={false}
            style={styles.chipScroll}
            contentContainerStyle={[styles.chips, wide && styles.wrapped]}
          >
            {chips.map(item => (
              <TieChip
                key={item.id}
                label={item.label}
                extra={String(item.count)}
                on={item.id === chip}
                onPress={() => setChip(item.id)}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}
      <ScrollView
        style={styles.tab}
        contentContainerStyle={[styles.list, column]}
      >
        <PersonTieRows
          personId={personId}
          rows={shown}
          onEdit={(tieId, otherId, suggest) => setEditing({ tieId, bId: otherId, suggest })}
        />
        {shown.length ? null : (
          <Text style={styles.empty}>{side ? `Nobody on ${nameOf(side.parentId)}'s side yet.` : 'No ties yet.'}</Text>
        )}
        {unplaced.length ? (
          <Text style={styles.hint}>
            {`Not on a side yet: ${unplacedNames}. Add a tie between them and ${sides.map(item => nameOf(item.parentId)).join(' or ')}.`}
          </Text>
        ) : null}
      </ScrollView>
      {editing ? (
        <TieEditorSheet
          tieId={editing.tieId}
          aId={personId}
          bId={editing.bId}
          suggest={editing.suggest}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tab: { flex: 1 },
  filters: { gap: 10, paddingBottom: 10 },
  sides: { paddingHorizontal: 16 },
  chipScroll: { flexGrow: 0, flexShrink: 0 },
  chips: { gap: 6, paddingHorizontal: 16 },
  wrapped: { flexDirection: 'row', flexWrap: 'wrap' },
  list: { gap: 10, paddingHorizontal: 16, paddingBottom: 24 },
  empty: { color: Colors.text.muted, fontSize: 13, textAlign: 'center', paddingVertical: 12 },
  hint: { color: Colors.text.muted, fontSize: 13, lineHeight: 19 },
});
