import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import { Linking, Pressable, StyleSheet } from 'react-native';
import { CornerDot } from '../../../components/corner-dot';
import { Text } from '../../../components/text';
import { useNewApkStore } from '../../../store/new-apk-store';
import { Colors } from '../../../utils/colors';

/** Shown when GitHub has a newer APK build than the installed one, so it can be opened without ntfy or GitHub. */
export function NewApkLink() {
  const release = useNewApkStore(state => state.release);
  const check = useNewApkStore(state => state.check);

  // Opening the App tab always asks again, so a build that just finished shows
  useEffect(() => {
    check(true);
  }, [check]);

  if (!release) return null;

  return (
    <Pressable
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      onPress={() => Linking.openURL(release.url).catch(() => undefined)}
      accessibilityRole="link"
      accessibilityLabel="New app build available, open download page"
    >
      <Ionicons
        name="download-outline"
        size={16}
        color={Colors.text.primary}
      />
      <Text
        style={styles.text}
        numberOfLines={1}
      >
        New app build · download APK
      </Text>
      <CornerDot style={styles.dot} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
    marginBottom: 8,
    backgroundColor: Colors.bg.elevated,
  },
  pressed: { opacity: 0.8 },
  dot: { top: 0, right: 4 },
  text: { color: Colors.text.primary, fontSize: 14, fontWeight: '600', flexShrink: 1 },
});
