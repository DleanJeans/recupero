import React from 'react';
import { StyleSheet, View } from 'react-native';
import { EmojiPicker } from '../../../components/emoji-picker';
import { ChoiceChips } from '../../../components/parts/choice-chips';
import { Text, TextInput } from '../../../components/text';
import { PART_ROLES, VISIT_OPTIONS } from '../../../data/parts-guide';
import type { PartDraft } from '../../../types/part';
import { Colors } from '../../../utils/colors';
import { getDraftIcon, getDraftName, getDraftRole } from '../../../utils/part-utils';

interface NameFieldsProps {
  draft: PartDraft;
  onChange: (values: Partial<PartDraft>) => void;
}

/** The last step: the part's icon and name, and when to come back to it. */
export function NameFields({ draft, onChange }: NameFieldsProps) {
  const name = getDraftName(draft);
  return (
    <View style={styles.fields}>
      <View style={styles.row}>
        <EmojiPicker
          value={getDraftIcon(draft)}
          onChangeText={icon => onChange({ icon })}
          nameHint={name}
          style={[styles.icon, { borderColor: PART_ROLES[getDraftRole(draft) ?? 'unknown'].color }]}
        />
        <TextInput
          style={styles.name}
          value={name}
          onChangeText={next => onChange({ name: next })}
          placeholder="Name"
          placeholderTextColor={Colors.text.muted}
          maxLength={40}
          accessibilityLabel="Name"
        />
      </View>
      <Text style={styles.label}>Tap the picture for another one. Visit it again:</Text>
      <ChoiceChips
        options={VISIT_OPTIONS.map(option => option.label)}
        isOn={label => VISIT_OPTIONS.find(option => option.label === label)?.days === draft.visitDays}
        onPress={label => onChange({ visitDays: VISIT_OPTIONS.find(option => option.label === label)?.days ?? 0 })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fields: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 58, height: 58, borderRadius: 29, borderWidth: 3 },
  name: {
    flex: 1,
    minWidth: 0,
    height: 54,
    borderRadius: 14,
    paddingHorizontal: 14,
    backgroundColor: Colors.bg.input,
    color: Colors.text.primary,
    fontSize: 18,
  },
  label: { color: '#bbb', fontSize: 15, lineHeight: 21 },
});
