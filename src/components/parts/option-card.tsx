import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SELF_COLOR } from '../../data/parts-guide';
import { Colors } from '../../utils/colors';
import { partTint } from '../../utils/part-styles';
import { Text } from '../text';

interface OptionCardProps {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  /** Of the icon, and of the border when it is the chosen one. */
  color?: string;
  label: string;
  hint?: string;
  selected?: boolean;
  /** On a sheet, which has the card's own colour. */
  raised?: boolean;
  /** Without it, the card only says something. */
  onPress?: () => void;
}

/** A big answer with an icon and a line that explains it. */
export function OptionCard({
  icon,
  color = SELF_COLOR,
  label,
  hint,
  selected = false,
  raised,
  onPress,
}: OptionCardProps) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        raised && styles.raised,
        selected && { borderColor: color, backgroundColor: partTint(color) },
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={onPress ? { selected } : undefined}
    >
      <Ionicons
        name={icon}
        size={27}
        color={color}
      />
      <View style={styles.texts}>
        <Text style={styles.label}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingVertical: 12,
    paddingHorizontal: 13,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: Colors.bg.card,
  },
  raised: { backgroundColor: Colors.bg.input },
  pressed: { opacity: 0.7 },
  texts: { flex: 1, minWidth: 0 },
  label: { color: Colors.text.primary, fontSize: 16.5, lineHeight: 22, fontWeight: '700' },
  hint: { color: '#bdbdbd', fontSize: 14.5, lineHeight: 20 },
});
