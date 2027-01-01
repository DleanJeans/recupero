import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { usePersonLabel } from '../../hooks/use-person-labels';
import { usePeopleStore } from '../../store/people-store';
import { Colors } from '../../utils/colors';
import { ME_ID } from '../../utils/people-map-utils';
import { getSelfEmoji } from '../../utils/self-utils';
import { AppIcon } from '../app-icon';
import { Button } from '../button';
import { CheckboxRow } from '../checkbox-row';
import { SegmentedControl } from '../segmented-control';
import { SheetDialog } from '../sheet-dialog';
import { Text, TextInput } from '../text';

const KINDS = [
  { id: 'family', label: 'Family' },
  { id: 'friends', label: 'Friends' },
] as const;
const KIND_EMOJIS = { family: '👪', friends: '👥' };

interface GroupEditorSheetProps {
  /** The group to change. Without it a new group is made. */
  groupId?: string;
  /** Start a new group with this person in it. */
  addPersonId?: string;
  onClose: () => void;
}

/** Name a family or a friend circle, and say whether it is your own family. */
export function GroupEditorSheet({ groupId, addPersonId, onClose }: GroupEditorSheetProps) {
  const group = usePeopleStore(state => state.groups.find(item => item.id === groupId));
  const addGroup = usePeopleStore(state => state.addGroup);
  const updateGroup = usePeopleStore(state => state.updateGroup);
  const removeGroup = usePeopleStore(state => state.removeGroup);
  const people = usePeopleStore(state => state.people);
  const myEmoji = usePeopleStore(state => getSelfEmoji(state.selfProfile[0]));
  const labelOf = usePersonLabel();
  const choices = [{ id: ME_ID, name: 'You', emoji: myEmoji }, ...people];
  const [memberIds, setMemberIds] = useState<string[]>(group?.memberIds ?? (addPersonId ? [addPersonId] : []));
  const toggleMember = (personId: string) => {
    if (memberIds.includes(personId)) setMemberIds(memberIds.filter(id => id !== personId));
    else setMemberIds([...memberIds, personId]);
  };
  const [name, setName] = useState(group?.name ?? '');
  const [kind, setKind] = useState<'family' | 'friends'>(group?.kind ?? 'friends');
  const [mine, setMine] = useState(!!group?.mine);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const save = () => {
    if (!name.trim()) return;
    const draft = { name, kind, emoji: KIND_EMOJIS[kind], mine: kind === 'family' && mine, memberIds };
    if (group) updateGroup(group.id, draft);
    else addGroup(draft);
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
      {people.length ? (
        <>
          <Text style={styles.label}>{`PEOPLE · ${memberIds.length}`}</Text>
          <View style={styles.chips}>
            {choices.map(person => {
              const on = memberIds.includes(person.id);
              return (
                <Pressable
                  key={person.id}
                  onPress={() => toggleMember(person.id)}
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
                    {labelOf(person)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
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
  label: { color: Colors.text.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: Colors.border.default,
    backgroundColor: Colors.bg.input,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipOn: { backgroundColor: Colors.text.primary, borderColor: Colors.text.primary },
  chipText: { color: Colors.text.secondary, fontSize: 13, fontWeight: '600' },
  chipTextOn: { color: Colors.bg.black },
  actions: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  spacer: { flex: 1 },
});
