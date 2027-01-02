import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { ChoiceChips } from '../../../components/parts/choice-chips';
import { Text } from '../../../components/text';
import { PART_FEELINGS, SELF_COLOR } from '../../../data/parts-guide';
import type { Part } from '../../../types/part';
import { Colors } from '../../../utils/colors';

interface FeelingCardProps {
  part: Part;
  feeling: string;
  onChange: (feeling: string) => void;
}

/** "A part of me feels …": said this way, there is room left for the rest of me. */
export function FeelingCard({ part, feeling, onChange }: FeelingCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <AppIcon
          value={part.icon}
          size={22}
        />
        <Text style={styles.sentence}>
          A part of me feels <Text style={styles.feeling}>{feeling || '…'}</Text>
        </Text>
      </View>
      <ChoiceChips
        options={PART_FEELINGS}
        isOn={option => option === feeling}
        onPress={onChange}
        small
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, backgroundColor: Colors.bg.card, padding: 14, gap: 12, minHeight: 120 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sentence: { flex: 1, color: Colors.text.primary, fontSize: 17, lineHeight: 23 },
  feeling: { color: SELF_COLOR, fontSize: 17, fontWeight: '700' },
});
