import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CheckboxRow } from '../../../components/checkbox-row';
import { Text } from '../../../components/text';
import type { TypedDate } from '../../../hooks/use-typed-date';
import { Colors } from '../../../utils/colors';
import { parseBirthday } from '../../../utils/people-utils';
import { formatStoredLunarDate, isVietnamese } from '../../../utils/person-life-utils';
import { DateField } from './date-field';

interface DeceasedFieldProps {
  deceased: boolean;
  deathDate: string;
  nationality: string;
  typed: TypedDate;
  /** Why the date can't be right, e.g. "in the future". */
  problem?: string;
  onToggle: () => void;
  onChangeDate: (date: string) => void;
}

/** Whether they have died and when, with the lunar date under it for Vietnamese people. */
export function DeceasedField({
  deceased,
  deathDate,
  nationality,
  typed,
  problem,
  onToggle,
  onChangeDate,
}: DeceasedFieldProps) {
  const lunar = isVietnamese(nationality) ? formatStoredLunarDate(deathDate) : undefined;
  const needsYear = isVietnamese(nationality) && deathDate !== '' && parseBirthday(deathDate)?.year == null;
  return (
    <View style={styles.field}>
      <CheckboxRow
        label="Deceased"
        checked={deceased}
        onToggle={onToggle}
      />
      {deceased ? (
        <>
          <DateField
            label={`DATE OF DEATH${problem ? ` · ${problem}` : ''}`}
            title="Date of death"
            typed={typed}
            stored={deathDate}
            start={new Date()}
            onChange={onChangeDate}
            invalid={problem != null}
          />
          {typed.valid && !problem && (lunar || needsYear) ? (
            <View style={styles.lunar}>
              <Ionicons
                name="moon-outline"
                size={15}
                color={Colors.text.muted}
              />
              <Text style={styles.lunarText}>
                {lunar ? `Lunar date: ${lunar}` : 'Add the year to see the lunar date'}
              </Text>
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 10 },
  lunar: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  lunarText: { flex: 1, color: Colors.text.secondary, fontSize: 14 },
});
