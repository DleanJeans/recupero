import { Ionicons } from '@expo/vector-icons';
import React, { type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { CueToggle } from '../../../components/cues/cue-toggle';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';

interface Props {
  icon: ComponentProps<typeof Ionicons>['name'];
  color: string;
  text: string;
  /** Set for an optional step, with its current state. */
  on?: boolean;
  onToggle?: (on: boolean) => void;
}

/** One line of what Start will do. */
export function PlanRow({ icon, color, text, on, onToggle }: Props) {
  return (
    <View style={styles.row}>
      <Ionicons
        name={icon}
        size={20}
        color={on === false ? Colors.text.dim : color}
      />
      <Text style={[styles.text, on === false && styles.off]}>{text}</Text>
      {onToggle ? (
        // A fixed-height box, so the switch never moves what is above it
        <View style={styles.toggle}>
          <CueToggle
            value={on ?? false}
            onValueChange={onToggle}
            accessibilityLabel={text}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 36 },
  text: { flex: 1, color: Colors.text.secondary, fontSize: 14 },
  off: { color: Colors.text.muted },
  toggle: { height: 28, justifyContent: 'center' },
});
