import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from '../../../components/text';
import type { JournalTool } from '../../../journal-editor/messages';
import { Colors } from '../../../utils/colors';
import { KeepFocusView } from './keep-focus-view';

interface JournalToolbarProps {
  /** Shows the button that hides the keyboard. */
  canHideKeyboard: boolean;
  onTool: (tool: JournalTool) => void;
  onHideKeyboard: () => void;
}

interface Tool {
  tool: JournalTool;
  label: string;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  letter?: string;
  /** For icons Ionicons doesn't have. */
  materialIcon?: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  color?: string;
}

const TOOLS: Tool[] = [
  { tool: 'box', label: 'Checkbox', icon: 'checkbox-outline', color: Colors.type.desirable },
  { tool: 'at', label: 'Link a person, task or behavior', icon: 'at', color: Colors.type.category },
  { tool: 'heading', label: 'Heading', letter: 'H' },
  { tool: 'bold', label: 'Bold', letter: 'B' },
  { tool: 'italic', label: 'Italic', letter: 'I' },
  { tool: 'list', label: 'List', icon: 'list' },
  { tool: 'outdent', label: 'Deindent', materialIcon: 'format-indent-decrease' },
  { tool: 'indent', label: 'Indent', materialIcon: 'format-indent-increase' },
  { tool: 'quote', label: 'Quote', letter: '❝' },
  { tool: 'undo', label: 'Undo', icon: 'arrow-undo' },
];

/** What is slow to type on a phone, right above the keyboard. */
export function JournalToolbar({ canHideKeyboard, onTool, onHideKeyboard }: JournalToolbarProps) {
  return (
    <KeepFocusView style={styles.bar}>
      {TOOLS.map(({ tool, label, icon, materialIcon, letter, color = Colors.text.secondary }) => (
        <Pressable
          key={tool}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          onPress={() => onTool(tool)}
          accessibilityRole="button"
          accessibilityLabel={label}
        >
          {icon ? (
            <Ionicons
              name={icon}
              size={22}
              color={color}
            />
          ) : materialIcon ? (
            <MaterialCommunityIcons
              name={materialIcon}
              size={22}
              color={color}
            />
          ) : (
            <Text style={[styles.letter, tool === 'italic' && styles.italic]}>{letter}</Text>
          )}
        </Pressable>
      ))}
      {canHideKeyboard && (
        <Pressable
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          onPress={onHideKeyboard}
          accessibilityRole="button"
          accessibilityLabel="Hide keyboard"
        >
          <Ionicons
            name="chevron-down"
            size={22}
            color={Colors.text.secondary}
          />
        </Pressable>
      )}
    </KeepFocusView>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    height: 48,
    paddingHorizontal: 4,
    backgroundColor: Colors.bg.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border.default,
  },
  button: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  pressed: { backgroundColor: Colors.bg.input },
  letter: { color: Colors.text.secondary, fontSize: 18, fontWeight: '700' },
  italic: { fontStyle: 'italic' },
});
