import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../utils/colors';
import { Text } from './text';

const HERE_COLOR = '#7dd3fc';

export interface PlaceLogNoteData {
  /** Logs at the place in the "Most logged here" window. */
  count: number;
  /** Values of the newest log there, e.g. "20 reps · 350 kcal". */
  lastValues?: string;
}

/** "📍 14× here  Last: 20 reps" line on a Routines card while sorted by Most logged here. */
export function PlaceLogNote({ count, lastValues }: PlaceLogNoteData) {
  return (
    <View
      style={styles.row}
      accessibilityLabel={`Logged ${count} times here${lastValues ? `, last ${lastValues}` : ''}`}
    >
      <Ionicons
        name="location-outline"
        size={12}
        color={HERE_COLOR}
      />
      <Text
        style={styles.count}
        numberOfLines={1}
      >
        {count}× here
      </Text>
      {lastValues ? (
        <Text
          style={styles.last}
          numberOfLines={1}
        >
          Last: {lastValues}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  count: { color: HERE_COLOR, fontSize: 12, fontWeight: '700', flexShrink: 0 },
  last: { flex: 1, color: Colors.text.muted, fontSize: 12, marginLeft: 6 },
});
