import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from '../../../components/text';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';

/** Header pill on the Tasks tab that opens the skill-tree projects. */
export function ProjectsHeaderButton() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  return (
    <Pressable
      onPress={() => navigation.navigate('Projects')}
      style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel="Projects"
    >
      <Ionicons
        name="git-network-outline"
        size={15}
        color={Colors.text.secondary}
      />
      <Text
        style={styles.label}
        numberOfLines={1}
      >
        Projects
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.bg.card,
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingVertical: 7,
    flexShrink: 0,
  },
  pressed: { opacity: 0.6 },
  label: { color: Colors.text.secondary, fontSize: 13, fontWeight: '600' },
});
