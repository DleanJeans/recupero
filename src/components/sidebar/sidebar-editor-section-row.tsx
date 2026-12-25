import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSidebarStore } from '../../store/sidebar-store';
import { Colors } from '../../utils/colors';
import { Button } from '../button';
import { TextInput } from '../text';

interface SidebarEditorSectionRowProps {
  id: string;
  name: string;
  /** The first section stays, so there is always one. */
  removable: boolean;
  onFocus: () => void;
}

/** A section's name in Customize: type to rename it, × joins its screens to the section above. */
export function SidebarEditorSectionRow({ id, name, removable, onFocus }: SidebarEditorSectionRowProps) {
  const renameSection = useSidebarStore(state => state.renameSection);
  const removeSection = useSidebarStore(state => state.removeSection);
  const [draft, setDraft] = useState(name);
  useEffect(() => setDraft(name), [name]);

  return (
    <View style={styles.row}>
      <TextInput
        style={styles.input}
        value={draft}
        onChangeText={text => {
          setDraft(text);
          // Saved while typing: Done closes the panel without the input losing focus first
          if (text.trim()) renameSection(id, text);
        }}
        onFocus={onFocus}
        onBlur={() => setDraft(name)}
        returnKeyType="done"
        maxLength={30}
        accessibilityLabel="Section name"
      />
      {removable && (
        <Button
          variant="icon"
          style={styles.remove}
          onPress={() => removeSection(id)}
          accessibilityLabel={`Remove section ${name}. Its screens join the one above`}
        >
          <Ionicons
            name="close"
            size={17}
            color={Colors.text.muted}
          />
        </Button>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', paddingBottom: 6 },
  input: {
    flex: 1,
    minWidth: 0,
    height: 32,
    marginHorizontal: 4,
    paddingHorizontal: 2,
    paddingVertical: 0,
    color: Colors.text.secondary,
    fontSize: 14,
    fontWeight: '700',
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderBottomColor: Colors.border.light,
  },
  remove: { minHeight: 34 },
});
