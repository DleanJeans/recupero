import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { SELF_COLOR } from '../../../data/parts-guide';
import { Colors } from '../../../utils/colors';
import { PART_TEXT } from '../../../utils/part-styles';

interface WhyNoteProps {
  children: string;
}

/** Why a question is asked, in a line or two: the little theory the exercise needs. */
export function WhyNote({ children }: WhyNoteProps) {
  return (
    <View style={styles.note}>
      <Ionicons
        name="bulb"
        size={19}
        color={SELF_COLOR}
      />
      <Text style={styles.text}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    flexDirection: 'row',
    gap: 10,
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 13,
    backgroundColor: Colors.bg.card,
  },
  text: { flex: 1, minWidth: 0, color: PART_TEXT, fontSize: 15, lineHeight: 21 },
});
