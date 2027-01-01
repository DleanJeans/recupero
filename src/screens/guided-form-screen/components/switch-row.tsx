import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CueToggle } from '../../../components/cues/cue-toggle';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';

interface Props {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}

export function SwitchRow({ label, hint, value, onChange }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.texts}>
        <Text style={styles.label}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      <CueToggle
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  texts: { flex: 1, gap: 2 },
  label: { color: Colors.text.secondary, fontSize: 14 },
  hint: { color: Colors.text.muted, fontSize: 12 },
});
