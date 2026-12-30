import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useDetectedNames } from '../../../hooks/use-detected-names';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { canReadChatNames } from '../../../utils/seen-names-sync';

/** The way to the names read from chat apps. Hidden where none can be read and none are kept. */
export function DetectedNamesLink() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const rows = useDetectedNames();
  if (rows.length === 0 && !canReadChatNames()) return null;
  const unknown = rows.filter(row => !row.person).length;
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={() => navigation.navigate('DetectedNames')}
      accessibilityRole="button"
    >
      <Text style={styles.emoji}>📡</Text>
      <View style={styles.text}>
        <Text style={styles.title}>Detected in apps</Text>
        <Text style={styles.detail}>
          {`${rows.length} name${rows.length === 1 ? '' : 's'}${unknown ? ` · ${unknown} not in People` : ''}`}
        </Text>
      </View>
      <Ionicons
        name="chevron-forward"
        size={18}
        color={Colors.text.faint}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  emoji: { fontSize: 20 },
  text: { flex: 1, gap: 2 },
  title: { color: Colors.text.primary, fontSize: 15, fontWeight: '700' },
  detail: { color: Colors.text.muted, fontSize: 12 },
  pressed: { opacity: 0.6 },
});
