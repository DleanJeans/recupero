import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMinuteTick } from '../../hooks/use-minute-tick';
import { usePeopleStore } from '../../store/people-store';
import { Colors } from '../../utils/colors';
import {
  buildTreeLayout,
  getClassicSegments,
  getMapGroups,
  getMapLines,
  getMyFamilyIds,
  getMyLink,
  ME_ID,
} from '../../utils/people-map-utils';
import { getSelfEmoji } from '../../utils/self-utils';
import { Text } from '../text';
import { PeopleMapCanvas } from './people-map-canvas';

interface AddTiesTreeProps {
  /** Whose ties are being added: highlighted on the tree. */
  anchorId: string;
  onPressPerson: (personId: string) => void;
}

const NONE: ReadonlySet<string> = new Set();
const nothing = () => {};

/** The family tree beside Add ties, growing as ties are saved. Tap someone to add theirs. */
export function AddTiesTree({ anchorId, onPressPerson }: AddTiesTreeProps) {
  const people = usePeopleStore(state => state.people);
  const ties = usePeopleStore(state => state.ties);
  const groups = usePeopleStore(state => state.groups);
  const contacts = usePeopleStore(state => state.contacts);
  const myEmoji = usePeopleStore(state => getSelfEmoji(state.selfProfile[0]));
  const now = useMinuteTick();
  const peopleById = useMemo(() => new Map(people.map(person => [person.id, person])), [people]);
  const mapGroups = useMemo(
    () =>
      getMapGroups(
        groups,
        people.map(person => person.id),
      ),
    [groups, people],
  );
  const layout = useMemo(() => buildTreeLayout(mapGroups, ties, NONE as Set<string>), [mapGroups, ties]);
  const plain = useMemo(() => getClassicSegments(layout.positions, ties, () => true), [layout, ties]);
  const lines = useMemo(
    () =>
      getMapLines({
        mode: 'tree',
        filter: 'group',
        positions: layout.positions,
        ties,
        mapGroups,
        myLink: id => getMyLink(id, ties, contacts, now),
      }),
    [layout, ties, mapGroups, contacts, now],
  );
  const family = getMyFamilyIds(mapGroups, ties);
  const fitTo = [...new Set([...family, ME_ID, anchorId])]
    .map(id => layout.positions.get(id))
    .filter(point => point != null);
  return (
    <View style={styles.pane}>
      <Text style={styles.title}>YOUR TREE SO FAR</Text>
      <PeopleMapCanvas
        mode="tree"
        layout={layout}
        lines={lines}
        plain={plain}
        people={peopleById}
        myEmoji={myEmoji}
        focusId={undefined}
        nearIds={NONE}
        myStrength={id => getMyLink(id, ties, contacts, now).strength}
        fitTo={fitTo}
        fitKey={`${ties.length}-${people.length}`}
        onPressPerson={onPressPerson}
        onPressLine={nothing}
        onPressBubble={nothing}
        onPressFold={nothing}
        onPressBackground={nothing}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  pane: { flex: 1, backgroundColor: Colors.bg.darker },
  title: {
    color: Colors.text.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    paddingHorizontal: 16,
    paddingTop: 14,
  },
});
