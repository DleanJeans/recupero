import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { showLevelUpPreview } from '../../../hooks/use-level-up-watch';
import { Colors } from '../../../utils/colors';

/** Plays the level-up dialog on the behavior with the most XP. */
export function LevelUpPreviewSection() {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>LEVEL UP</Text>
      <View style={styles.card}>
        <Text style={styles.hint}>
          A dialog with confetti shows the behavior and its XP bar filling when it levels up.
        </Text>
        <Button
          variant="secondary"
          style={styles.button}
          onPress={showLevelUpPreview}
        >
          <View style={styles.buttonInner}>
            <Ionicons
              name="play-outline"
              size={16}
              color={Colors.text.secondary}
            />
            <Text
              style={styles.buttonLabel}
              numberOfLines={1}
            >
              Preview
            </Text>
          </View>
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 24, marginHorizontal: 16 },
  sectionTitle: {
    color: Colors.text.faint,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: { backgroundColor: Colors.bg.card, borderRadius: 8, padding: 12, gap: 10 },
  hint: { color: Colors.text.faint, fontSize: 12 },
  button: { padding: 12, alignItems: 'center' },
  buttonInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  buttonLabel: { color: Colors.text.secondary, fontSize: 15, fontWeight: '600' },
});
