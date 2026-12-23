import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useHealthBarsStore } from '../../../store/health-bars-store';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';

/** Opens the Mind and Body health bars' settings, and says whether they are on. */
export function HealthBarsSettingsRow() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const enabled = useHealthBarsStore(state => state.enabled);
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={() => navigation.navigate('HealthBarsSettings')}
      accessibilityRole="button"
    >
      <Text style={styles.emoji}>🫀</Text>
      <View style={styles.labels}>
        <Text style={styles.label}>Health bars (experimental)</Text>
        <Text style={styles.hint}>Mind and Body: low needs and short sleep hurt them, rest and sunlight heal</Text>
      </View>
      <Text
        style={[styles.state, enabled && styles.on]}
        numberOfLines={1}
      >
        {enabled ? 'On ›' : 'Off ›'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: Colors.bg.card,
    marginTop: 8,
  },
  pressed: { opacity: 0.7 },
  emoji: { fontSize: 18, width: 24, textAlign: 'center' },
  labels: { flex: 1, gap: 2 },
  label: { color: Colors.text.secondary, fontSize: 15 },
  hint: { color: Colors.text.faint, fontSize: 12 },
  state: { flexShrink: 0, minWidth: 40, textAlign: 'right', color: Colors.text.muted, fontSize: 14, fontWeight: '700' },
  on: { color: Colors.type.desirable },
});
