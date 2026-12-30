import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GroupEditorSheet } from '../../../components/people/group-editor-sheet';
import { Text } from '../../../components/text';
import { usePeopleStore } from '../../../store/people-store';
import { Colors } from '../../../utils/colors';

interface PersonGroupsProps {
  personId: string;
}

/** Groups on the profile: tap a group to put this person in it or take them out, hold to rename it. */
export function PersonGroups({ personId }: PersonGroupsProps) {
  const groups = usePeopleStore(state => state.groups);
  const toggleGroupMember = usePeopleStore(state => state.toggleGroupMember);
  const [editing, setEditing] = useState<{ groupId?: string } | null>(null);
  return (
    <View style={styles.section}>
      <Text style={styles.label}>GROUPS</Text>
      <View style={styles.chips}>
        {groups.map(group => {
          const on = group.memberIds.includes(personId);
          return (
            <Pressable
              key={group.id}
              onPress={() => toggleGroupMember(group.id, personId)}
              onLongPress={() => setEditing({ groupId: group.id })}
              style={[styles.chip, on && styles.chipOn]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityHint="Hold to rename or delete the group"
            >
              <Text
                style={[styles.chipText, on && styles.chipTextOn]}
                numberOfLines={1}
              >
                {`${group.emoji} ${group.name}`}
              </Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => setEditing({})}
          style={[styles.chip, styles.newChip]}
          accessibilityRole="button"
        >
          <Text style={styles.chipText}>+ New group</Text>
        </Pressable>
      </View>
      {groups.length ? <Text style={styles.hint}>Hold a group to rename or delete it.</Text> : null}
      {editing ? (
        <GroupEditorSheet
          groupId={editing.groupId}
          addPersonId={editing.groupId ? undefined : personId}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  label: { color: Colors.text.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    borderWidth: 1,
    borderColor: Colors.border.default,
    backgroundColor: Colors.bg.input,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipOn: { backgroundColor: Colors.text.primary, borderColor: Colors.text.primary },
  newChip: { borderStyle: 'dashed', backgroundColor: 'transparent' },
  chipText: { color: Colors.text.secondary, fontSize: 13, fontWeight: '600' },
  chipTextOn: { color: Colors.bg.black },
  hint: { color: Colors.text.faint, fontSize: 12 },
});
