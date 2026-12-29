import { Ionicons } from '@expo/vector-icons';
import * as Updates from 'expo-updates';
import React, { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import {
  type ApkRelease,
  fetchLatestApkRelease,
  isNewerThanInstall,
  releasePrefixForChannel,
} from '../../../utils/new-apk-utils';

/** Shown when GitHub has a newer APK build than the installed one, so it can be opened without ntfy or GitHub. */
export function NewApkLink({ installedAt }: { installedAt: Date | null }) {
  const [release, setRelease] = useState<ApkRelease | null>(null);

  useEffect(() => {
    // The iPhone version gets the same update channel, but can't install an APK
    if (Platform.OS !== 'android') return;
    const prefix = releasePrefixForChannel(Updates.channel);
    if (!prefix || __DEV__ || !installedAt) return;
    let cancelled = false;
    fetchLatestApkRelease(prefix)
      .then(latest => {
        if (!cancelled && latest && isNewerThanInstall(latest, installedAt)) setRelease(latest);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [installedAt]);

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
  text: { color: Colors.text.primary, fontSize: 14, fontWeight: '600', flexShrink: 1 },
});
