import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';

interface ListToggleProps {
  label: string;
  accessibilityLabel: string;
  checked: boolean;
  onPress: () => void;
}

/** Small labelled switch on the log list's first section header. */
export function ListToggle({ label, accessibilityLabel, checked, onPress }: ListToggleProps) {
  return (
    <Pressable
      style={styles.toggle}
      onPress={onPress}
      accessibilityRole="switch"
      accessibilityState={{ checked }}
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
    >
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.track, checked && styles.trackOn]}>
        <View style={[styles.knob, checked && styles.knobOn]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  label: {
    color: Colors.text.muted,
    fontSize: 12,
  },
  track: {
    width: 30,
    height: 17,
    borderRadius: 9,
    padding: 2,
    backgroundColor: Colors.border.default,
  },
  trackOn: {
    backgroundColor: '#4ADE80',
  },
  knob: {
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: Colors.text.muted,
  },
  knobOn: {
    marginLeft: 'auto',
    backgroundColor: '#000',
  },
});
