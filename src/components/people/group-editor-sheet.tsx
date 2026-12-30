import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { usePeopleStore } from '../../store/people-store';
import { Colors } from '../../utils/colors';
import { Button } from '../button';
import { CheckboxRow } from '../checkbox-row';
import { SegmentedControl } from '../segmented-control';
import { SheetDialog } from '../sheet-dialog';
import { TextInput } from '../text';

const KINDS = [
  { id: 'family', label: 'Family' },
  { id: 'friends', label: 'Friends' },
] as const;
const KIND_EMOJIS = { family: '👪', friends: '👥' };

interface GroupEditorSheetProps {
  /** The group to change. Without it a new group is made. */
  groupId?: string;
  /** Put this person in the new group. */
  addPersonId?: string;
  onClose: () => void;
}

/** Name a family or a friend circle, and say whether it is your own family. */
export function GroupEditorSheet({ groupId, addPersonId, onClose }: GroupEditorSheetProps) {
  const group = usePeopleStore(state => state.groups.find(item => item.id === groupId));
  const addGroup = usePeopleStore(state => state.addGroup);
  const updateGroup = usePeopleStore(state => state.updateGroup);
  const removeGroup = usePeopleStore(state => state.removeGroup);
  const [name, setName] = useState(group?.name ?? '');
  const [kind, setKind] = useState<'family' | 'friends'>(group?.kind ?? 'friends');
  const [mine, setMine] = useState(!!group?.mine);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const save = () => {
    if (!name.trim()) return;
    const draft = { name, kind, emoji: KIND_EMOJIS[kind], mine: kind === 'family' && mine };
    if (group) updateGroup(group.id, draft);
    else addGroup({ ...draft, memberIds: addPersonId ? [addPersonId] : [] });
    onClose();
  };

  const remove = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    if (group) removeGroup(group.id);
    onClose();
  };

  return (
    <SheetDialog
      title={group ? 'Edit group' : 'New group'}
      hint="People in a group sit together on the people map. Someone can be in more than one."
      onClose={onClose}
    >
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder="Name, e.g. High school"
        placeholderTextColor={Colors.text.faint}
        autoFocus={!group}
      />
      <SegmentedControl
        options={KINDS}
        value={kind}
        onChange={setKind}
      />
      {kind === 'family' ? (
        <CheckboxRow
          label="This is my family"
          hint="Your family is the tree you are part of. Other families show as their own small trees."
          checked={mine}
          onToggle={() => setMine(!mine)}
        />
      ) : null}
      <View style={styles.actions}>
        {group ? (
          <Button
            variant="ghost"
            onPress={remove}
          >
            {confirmDelete ? 'Tap again to delete' : 'Delete'}
          </Button>
        ) : null}
        <View style={styles.spacer} />
        <Button
          onPress={save}
          disabled={!name.trim()}
        >
          Save
        </Button>
      </View>
    </SheetDialog>
  );
}

const styles = StyleSheet.create({
  input: {
    backgroundColor: Colors.bg.input,
    color: Colors.text.primary,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 16,
  },
  actions: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  spacer: { flex: 1 },
});
