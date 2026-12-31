import React from 'react';
import { StyleSheet, View } from 'react-native';
import { RELATION_ROWS } from '../../utils/add-ties-utils';
import { Colors } from '../../utils/colors';
import { RELATION_LABELS, type RelationChoice } from '../../utils/people-map-utils';
import { Text } from '../text';
import { TieChip } from './tie-chip';

interface RelationRowsProps {
  value?: RelationChoice;
  onChange: (relation: RelationChoice) => void;
}

/** The relations in rows by generation, so the eye goes straight to one. */
export function RelationRows({ value, onChange }: RelationRowsProps) {
  return (
    <View style={styles.rows}>
      {RELATION_ROWS.map(row => (
        <View
          key={row.title}
          style={styles.row}
        >
          <Text style={styles.title}>{row.title}</Text>
          <View style={styles.wrap}>
            {row.relations.map(relation => (
              <TieChip
                key={relation}
                label={RELATION_LABELS[relation]}
                on={relation === value}
                onPress={() => onChange(relation)}
              />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { width: 78, color: Colors.text.muted, fontSize: 12 },
  wrap: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
