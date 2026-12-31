import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Colors } from '../../utils/colors';
import { Text } from '../text';

interface TieChipProps {
  label: string;
  on?: boolean;
  onPress: () => void;
  /** Grey words after the label, e.g. how they are already linked. */
  extra?: string;
  /** Dashed, for adding something that isn't there yet. */
  add?: boolean;
  accessibilityLabel?: string;
}

/** A small pill to pick a person, a relation or a strength. */
export function TieChip({ label, on, onPress, extra, add, accessibilityLabel }: TieChipProps) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, on && styles.chipOn, add && styles.chipAdd]}
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      accessibilityLabel={accessibilityLabel}
    >
      <Text
        style={[styles.text, on && styles.textOn, add && styles.textAdd]}
        numberOfLines={1}
      >
        {label}
      </Text>
      {extra ? (
        <Text
          style={[styles.extra, on && styles.textOn]}
          numberOfLines={1}
        >
          {extra}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: '100%',
    borderWidth: 1,
    borderColor: Colors.border.default,
    backgroundColor: Colors.bg.input,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipOn: { backgroundColor: Colors.text.primary, borderColor: Colors.text.primary },
  chipAdd: { backgroundColor: 'transparent', borderStyle: 'dashed', borderColor: Colors.cue.location },
  text: { color: Colors.text.secondary, fontSize: 13, fontWeight: '600', flexShrink: 1 },
  textOn: { color: Colors.bg.black },
  textAdd: { color: Colors.cue.location },
  extra: { color: Colors.text.muted, fontSize: 12, flexShrink: 0 },
});
