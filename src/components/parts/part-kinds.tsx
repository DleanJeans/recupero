import React from 'react';
import { StyleSheet, View } from 'react-native';
import { PART_ROLES, SELF_COLOR } from '../../data/parts-guide';
import { Colors } from '../../utils/colors';
import { PART_TEXT } from '../../utils/part-styles';
import { Text } from '../text';

const KINDS = [
  {
    label: 'You',
    color: SELF_COLOR,
    about: 'The calm, curious one who can listen to the others. IFS calls this Self.',
  },
  ...(['manager', 'firefighter', 'exile'] as const).map(role => ({
    label: PART_ROLES[role].plural,
    color: PART_ROLES[role].color,
    about: PART_ROLES[role].about,
  })),
];

/** Who is who on the map. */
export function PartKinds() {
  return (
    <View style={styles.kinds}>
      {KINDS.map(({ label, color, about }) => (
        <View
          key={label}
          style={styles.kind}
        >
          <View style={[styles.dot, { backgroundColor: color }]} />
          <View style={styles.texts}>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.about}>{about}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  kinds: { gap: 14 },
  kind: { flexDirection: 'row', gap: 12 },
  dot: { width: 16, height: 16, borderRadius: 8, marginTop: 3 },
  texts: { flex: 1, minWidth: 0 },
  label: { color: Colors.text.primary, fontSize: 16, lineHeight: 21, fontWeight: '700' },
  about: { color: PART_TEXT, fontSize: 15, lineHeight: 21 },
});
