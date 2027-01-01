import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CueToggle } from '../../../components/cues/cue-toggle';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';

interface Props {
  title: string;
  /** Set when the whole section can be switched off. */
  on?: boolean;
  onToggle?: (on: boolean) => void;
  children: React.ReactNode;
}

export function FormSection({ title, on, onToggle, children }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title}>{title}</Text>
        {onToggle ? (
          <CueToggle
            value={on ?? false}
            onValueChange={onToggle}
            accessibilityLabel={title}
          />
        ) : null}
      </View>
      {on === false ? null : children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: 12, borderRadius: 14, backgroundColor: Colors.bg.input },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 28 },
  title: { flexShrink: 1, color: Colors.text.primary, fontSize: 15, fontWeight: '700' },
});
