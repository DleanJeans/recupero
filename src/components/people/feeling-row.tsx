import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Colors } from '../../utils/colors';
import { FEELING_COLORS, FEELING_LABELS, FEELINGS } from '../../utils/people-map-utils';
import { Text } from '../text';

interface FeelingRowProps {
  value: number;
  onChange: (feeling: number) => void;
}

/** Bad to Great, each with the colour of its line on the map. */
export function FeelingRow({ value, onChange }: FeelingRowProps) {
  return (
    <View style={styles.feelings}>
      {FEELINGS.map(feeling => {
        const on = feeling === value;
        return (
          <Pressable
            key={feeling}
            onPress={() => onChange(feeling)}
            style={[styles.feeling, on && styles.feelingOn]}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
          >
            <View style={[styles.bar, { backgroundColor: FEELING_COLORS[feeling] }]} />
            <Text
              style={[styles.text, on && styles.textOn]}
              numberOfLines={1}
            >
              {FEELING_LABELS[feeling]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  feelings: { flexDirection: 'row', gap: 4 },
  feeling: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: Colors.bg.input,
  },
  feelingOn: { borderColor: Colors.text.primary, backgroundColor: Colors.text.lightest },
  bar: { width: 22, height: 5, borderRadius: 3 },
  text: { color: Colors.text.secondary, fontSize: 12, fontWeight: '600' },
  textOn: { color: Colors.bg.black },
});
