import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Colors } from '../../utils/colors';
import { Text } from '../text';

interface SidebarOptionRowProps<T extends string | boolean> {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}

/** A Customize option with its choices side by side. */
export function SidebarOptionRow<T extends string | boolean>({
  label,
  value,
  options,
  onChange,
}: SidebarOptionRowProps<T>) {
  return (
    <View style={styles.row}>
      <Text
        style={styles.label}
        numberOfLines={1}
      >
        {label}
      </Text>
      <View style={styles.choices}>
        {options.map(option => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.label}
              style={[styles.choice, selected && styles.selected]}
              onPress={() => onChange(option.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={`${label}: ${option.label}`}
            >
              <Text
                style={[styles.choiceText, selected && styles.selectedText]}
                numberOfLines={1}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 4 },
  label: { flex: 1, minWidth: 0, color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
  choices: { flexDirection: 'row', padding: 3, borderRadius: 10, backgroundColor: Colors.bg.dark },
  choice: { height: 32, paddingHorizontal: 13, borderRadius: 8, justifyContent: 'center' },
  selected: { backgroundColor: Colors.text.white },
  choiceText: { color: Colors.text.light, fontSize: 13, fontWeight: '600' },
  selectedText: { color: Colors.bg.black },
});
