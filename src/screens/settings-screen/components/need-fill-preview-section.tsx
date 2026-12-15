import { Ionicons } from '@expo/vector-icons';
import { type NavigationProp, useNavigation } from '@react-navigation/native';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useNeedFillPreviewStore } from '../../../store/need-fill-preview-store';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { buildNeedFillPreview } from '../../../utils/need-fill-utils';
import { NEED_IDS } from '../../../utils/need-utils';

function playPreview(navigation: NavigationProp<RootStackParamList>) {
  const behavior = useBehaviorStore.getState().behaviors.find(item => item.archivedAt == null);
  useNeedFillPreviewStore.getState().showPreview(buildNeedFillPreview(NEED_IDS, behavior));
  navigation.navigate('Home');
}

/** Plays the "needs filled" card that slides down on Routines after a log or sync. */
export function NeedFillPreviewSection() {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>NEEDS FILLED</Text>
      <View style={styles.card}>
        <Text style={styles.hint}>The card that slides down on Routines when a log or sync fills your needs.</Text>
        <Button
          variant="secondary"
          style={styles.button}
          onPress={() => playPreview(navigation)}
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
