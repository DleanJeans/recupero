import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { BlackAndWhite } from '../../../components/black-and-white';
import { Button } from '../../../components/button';
import { PersonTieRows } from '../../../components/people/person-tie-rows';
import { TieEditorSheet } from '../../../components/people/tie-editor-sheet';
import { Text } from '../../../components/text';
import { usePersonLabel } from '../../../hooks/use-person-labels';
import { usePeopleStore } from '../../../store/people-store';
import { Colors } from '../../../utils/colors';
import { ME_ID } from '../../../utils/people-map-utils';
import { describeDeath } from '../../../utils/person-life-utils';
import { getSelfEmoji } from '../../../utils/self-utils';

export interface OpenTie {
  tieId?: string;
  otherId: string;
}

interface PersonMapPanelProps {
  personId: string;
  /** A tie to open right away, when its line was clicked. */
  initialTie?: OpenTie;
  /** On the family tree, for someone with children: whether they are hidden. */
  folded?: boolean;
  onClose: () => void;
  onAddTie: () => void;
  onOpenProfile: () => void;
  onToggleFold: () => void;
}

/** A clicked person beside the map on a wide window: their ties, each editable in place. */
export function PersonMapPanel({
  personId,
  initialTie,
  folded,
  onClose,
  onAddTie,
  onOpenProfile,
  onToggleFold,
}: PersonMapPanelProps) {
  const person = usePeopleStore(state => state.people.find(item => item.id === personId));
  const groups = usePeopleStore(state => state.groups);
  const myEmoji = usePeopleStore(state => getSelfEmoji(state.selfProfile[0]));
  const [open, setOpen] = useState(initialTie);
  const me = personId === ME_ID;
  const labelOf = usePersonLabel();
  const groupNames = groups.filter(group => group.memberIds.includes(personId)).map(group => group.name);
  const toggle = (tieId: string | undefined, otherId: string) =>
    setOpen(current => (current?.tieId === tieId && current?.otherId === otherId ? undefined : { tieId, otherId }));

  const deceased = !me && person?.deceased ? person : undefined;
  const icon = (
    <AppIcon
      value={me ? myEmoji : (person?.emoji ?? '🧑')}
      size={20}
      boxSize={30}
      imageRadius={15}
    />
  );

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        {deceased ? (
          <BlackAndWhite
            size={30}
            background={Colors.bg.card}
          >
            {icon}
          </BlackAndWhite>
        ) : (
          icon
        )}
        <Text
          style={styles.title}
          numberOfLines={1}
        >
          {me ? 'You' : person ? labelOf(person) : 'Someone'}
        </Text>
        <Button
          variant="icon"
          onPress={onClose}
          accessibilityLabel="Close"
        >
          <Ionicons
            name="close"
            size={22}
            color={Colors.text.light}
          />
        </Button>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {deceased ? <Text style={styles.hint}>{describeDeath(deceased)}</Text> : null}
        {groupNames.length ? <Text style={styles.hint}>{groupNames.join(', ')}</Text> : null}
        <PersonTieRows
          personId={personId}
          onEdit={toggle}
          open={open}
          openContent={
            open ? (
              <TieEditorSheet
                key={`${open.tieId}-${open.otherId}`}
                inline
                tieId={open.tieId}
                aId={personId}
                bId={open.otherId}
                onClose={() => setOpen(undefined)}
              />
            ) : null
          }
        />
      </ScrollView>
      <View style={styles.actions}>
        <Button
          variant="secondary"
          style={styles.grow}
          onPress={onOpenProfile}
        >
          Open profile
        </Button>
        <Button
          variant="primary"
          style={styles.grow}
          onPress={onAddTie}
        >
          Add ties
        </Button>
        {folded != null ? (
          <Button
            variant="secondary"
            onPress={onToggleFold}
          >
            {folded ? 'Show kids' : 'Hide kids'}
          </Button>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { width: 380, backgroundColor: Colors.bg.card, borderLeftWidth: 1, borderLeftColor: Colors.border.default },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14, paddingRight: 6, minHeight: 52 },
  title: { flex: 1, color: Colors.text.primary, fontSize: 18, fontWeight: '700' },
  content: { gap: 10, paddingHorizontal: 14, paddingBottom: 14 },
  hint: { color: Colors.text.light, fontSize: 13 },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.border.default,
  },
  grow: { flexGrow: 1 },
});
