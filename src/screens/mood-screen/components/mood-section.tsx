import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';

interface MoodSectionProps {
  title?: string;
  /** Grey text at the right of the title. */
  detail?: string;
  children: React.ReactNode;
}

/** A card of the Mood screen. Stateless. */
export function MoodSection({ title, detail, children }: MoodSectionProps) {
  return (
    <View style={styles.card}>
      {title ? (
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          {detail ? (
            <Text
              style={styles.detail}
              numberOfLines={1}
            >
              {detail}
            </Text>
          ) : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bg.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border.default,
    padding: 13,
    gap: 10,
  },
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 },
  title: { color: Colors.text.primary, fontSize: 16, fontWeight: '700', flexShrink: 0 },
  detail: { flexShrink: 1, color: Colors.text.muted, fontSize: 12.5 },
});
