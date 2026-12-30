import { Ionicons } from '@expo/vector-icons';
import { type NavigationProp, useNavigation } from '@react-navigation/native';
import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useNameTrackingStore } from '../../../store/name-tracking-store';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';

/** Opens Chats and projects. Names are read on Android; elsewhere it shows once some were matched there. */
export function ChatsProjectsLink() {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const hasLinks = useNameTrackingStore(state => state.links.length > 0 || state.chatTimes.length > 0);
  if (Platform.OS !== 'android' && !hasLinks) return null;
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>CHATS AND PROJECTS</Text>
      <Pressable
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
        onPress={() => navigation.navigate('ChatsProjects')}
        accessibilityRole="button"
      >
        <View style={styles.text}>
          <Text
            style={styles.label}
            numberOfLines={1}
          >
            Time by person and by project
          </Text>
          <Text
            style={styles.hint}
            numberOfLines={1}
          >
            Messenger, WhatsApp, Claude, Claude Duet
          </Text>
        </View>
        <Ionicons
          name="chevron-forward"
          size={18}
          color={Colors.text.faint}
        />
      </Pressable>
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
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.bg.card,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  pressed: { opacity: 0.7 },
  text: { flex: 1, minWidth: 0, gap: 2 },
  label: { color: Colors.text.secondary, fontSize: 15 },
  hint: { color: Colors.text.faint, fontSize: 12 },
});
