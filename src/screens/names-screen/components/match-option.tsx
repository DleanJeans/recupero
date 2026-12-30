import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';

interface MatchOptionProps {
  icon: string;
  label: string;
  hint: string;
  selected?: boolean;
  onPress: () => void;
}

/** One thing a name can be matched to. */
export function MatchOption({ icon, label, hint, selected, onPress }: MatchOptionProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.option, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: selected === true }}
    >
      <View style={styles.icon}>
        <AppIcon
          value={icon}
          size={20}
          boxSize={26}
          imageRadius={13}
        />
      </View>
      <View style={styles.text}>
        <Text
          style={styles.label}
          numberOfLines={1}
        >
          {label}
        </Text>
        <Text
          style={styles.hint}
          numberOfLines={1}
        >
          {hint}
        </Text>
      </View>
      {selected ? (
        <Ionicons
          name="checkmark"
          size={20}
          color={Colors.type.desirable}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: Colors.bg.input,
  },
  pressed: { opacity: 0.7 },
  icon: { width: 28, alignItems: 'center' },
  text: { flex: 1, minWidth: 0 },
  label: { color: Colors.text.white, fontSize: 15, fontWeight: '600' },
  hint: { color: Colors.text.light, fontSize: 12 },
});
