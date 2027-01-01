import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { PersonTieRows } from '../../../components/people/person-tie-rows';
import { SheetDialog } from '../../../components/sheet-dialog';
import { usePersonLabel } from '../../../hooks/use-person-labels';
import { usePeopleStore } from '../../../store/people-store';
import { ME_ID } from '../../../utils/people-map-utils';
import { describeDeath } from '../../../utils/person-life-utils';

interface PersonMapSheetProps {
  personId: string;
  /** On the family tree, for someone with children: whether they are hidden. */
  folded?: boolean;
  onClose: () => void;
  onEditTie: (tieId: string | undefined, otherId: string) => void;
  onAddTie: () => void;
  onOpenProfile: () => void;
  onToggleFold: () => void;
}

/** A tapped person on the map: their ties, and ways to add one, open their profile or hide their children. */
export function PersonMapSheet({
  personId,
  folded,
  onClose,
  onEditTie,
  onAddTie,
  onOpenProfile,
  onToggleFold,
}: PersonMapSheetProps) {
  const person = usePeopleStore(state => state.people.find(item => item.id === personId));
  const groups = usePeopleStore(state => state.groups);
  const me = personId === ME_ID;
  const labelOf = usePersonLabel();
  const groupNames = groups.filter(group => group.memberIds.includes(personId)).map(group => group.name);
  return (
    <SheetDialog
      title={me ? 'You' : person ? labelOf(person) : 'Someone'}
      hint={[
        !me && person?.deceased ? describeDeath(person) : '',
        groupNames.length ? groupNames.join(', ') : me ? '' : 'In no group yet: add one from their profile.',
      ]
        .filter(Boolean)
        .join('\n')}
      onClose={onClose}
    >
      <PersonTieRows
        personId={personId}
        onEdit={onEditTie}
      />
      <View style={styles.actions}>
        <Button
          variant="secondary"
          style={styles.grow}
          onPress={onOpenProfile}
        >
          Open profile
        </Button>
        <Button
          variant="secondary"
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
    </SheetDialog>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  grow: { flexGrow: 1 },
});
