import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { CategoryTwoMinute, MetadataField } from '../../types/behavior';
import { Colors } from '../../utils/colors';
import { getCountFieldOptions } from '../../utils/sprint-utils';
import { CheckboxRow } from '../checkbox-row';
import { SelectPill } from '../select-pill';
import { Text } from '../text';

interface Props {
  value: CategoryTwoMinute | false | undefined;
  /** The form's metadata fields, saved or not. */
  fields: MetadataField[];
  onChange: (value: CategoryTwoMinute | false | undefined) => void;
}

/** Category form: the 2-minute timer of its behaviours (on unless unticked), and the number field it counts in. */
export function CategoryTwoMinuteField({ value, fields, onChange }: Props) {
  const options = getCountFieldOptions(fields);
  const picked =
    options.find(field => value && field.key === value.countField) ??
    options.find(field => /\breps?\b/i.test(`${field.label} ${field.unit ?? ''}`)) ??
    options[0];
  return (
    <CheckboxRow
      label="2-minute timer"
      hint="A button that counts down 2 minutes, then logs your score"
      checked={value !== false}
      onToggle={() => onChange(value === false ? undefined : false)}
    >
      {value !== false && (
        <View style={styles.body}>
          {options.length === 0 ? (
            <Text style={styles.label}>Add a number field such as Reps to log a score</Text>
          ) : (
            <>
              <Text style={styles.label}>Count in</Text>
              <View style={styles.options}>
                {options.map(field => (
                  <SelectPill
                    key={field.key}
                    label={field.label || field.key}
                    active={field === picked}
                    onPress={() => onChange({ countField: field.key })}
                    activeBtnStyle={styles.active}
                    activeTextStyle={styles.activeText}
                    style={styles.option}
                  />
                ))}
              </View>
            </>
          )}
        </View>
      )}
    </CheckboxRow>
  );
}

const styles = StyleSheet.create({
  body: { gap: 8, paddingTop: 4 },
  label: { color: Colors.text.muted, fontSize: 12, fontWeight: '600' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  option: {
    paddingHorizontal: 12,
    minHeight: 36,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border.default,
  },
  active: { backgroundColor: '#13314f' },
  activeText: { color: '#8cc8ff', fontWeight: '600' },
});
