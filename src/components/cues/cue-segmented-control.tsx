import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useIsLandscape } from '../../hooks/use-wide-layout';
import { Colors } from '../../utils/colors';
import { segmentStyles } from '../../utils/segment-styles';
import { Text } from '../text';

interface CueSegmentedControlProps<T extends string> {
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
  /** In landscape, only as wide as its labels instead of the whole row. For rows on a screen, not in a sheet. */
  fit?: boolean;
}

export function CueSegmentedControl<T extends string>({ value, options, onChange, fit }: CueSegmentedControlProps<T>) {
  const landscape = useIsLandscape();
  const fitted = fit && landscape;
  return (
    <View style={[styles.control, fitted && segmentStyles.fitRow]}>
      {options.map(option => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            style={({ pressed }) => [
              styles.option,
              fitted ? segmentStyles.fitItem : segmentStyles.fill,
              selected && styles.selectedOption,
              pressed && styles.pressed,
            ]}
            onPress={() => onChange(option.value)}
          >
            <Text
              style={[styles.label, selected && styles.selectedLabel]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  control: {
    flexDirection: 'row',
    gap: 4,
    backgroundColor: Colors.bg.input,
    borderRadius: 10,
    padding: 4,
  },
  option: { alignItems: 'center', borderRadius: 8, paddingHorizontal: 4, paddingVertical: 9 },
  selectedOption: { backgroundColor: Colors.bg.elevated },
  label: { color: Colors.text.faint, fontSize: 13, fontWeight: '700' },
  selectedLabel: { color: Colors.text.primary },
  pressed: { opacity: 0.7 },
});
