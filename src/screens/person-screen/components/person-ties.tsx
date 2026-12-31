import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { AddTiesScreen } from '../../../components/people/add-ties-screen';
import { PersonTieRows } from '../../../components/people/person-tie-rows';
import { TieEditorSheet } from '../../../components/people/tie-editor-sheet';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';

interface PersonTiesProps {
  personId: string;
}

/** Ties on the profile: who this person is linked to and how they get along. Saved as soon as they change. */
export function PersonTies({ personId }: PersonTiesProps) {
  const [editing, setEditing] = useState<{ tieId?: string; bId?: string } | null>(null);
  const [adding, setAdding] = useState(false);
  return (
    <View style={styles.section}>
      <Text style={styles.label}>TIES</Text>
      <PersonTieRows
        personId={personId}
        onEdit={(tieId, otherId) => setEditing({ tieId, bId: otherId })}
      />
      <Button
        size="sm"
        variant="secondary"
        style={styles.add}
        onPress={() => setAdding(true)}
      >
        Add ties
      </Button>
      {adding ? (
        <AddTiesScreen
          anchorId={personId}
          onClose={() => setAdding(false)}
        />
      ) : null}
      {editing ? (
        <TieEditorSheet
          tieId={editing.tieId}
          aId={personId}
          bId={editing.bId}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  label: { color: Colors.text.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  add: { alignSelf: 'flex-start' },
});
