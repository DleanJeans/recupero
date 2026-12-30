import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { AppUsage } from '../../../../modules/app-usage';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { useAppUsagePermission } from '../../../hooks/use-app-usage-permission';
import { Colors } from '../../../utils/colors';

/** What is still missing before names can be read: a newer APK, or one of Android's two switches. */
export function NameAccessNotes({ readable }: { readable: boolean }) {
  const { siteTracking, usageAccess } = useAppUsagePermission();
  if (!readable) {
    return (
      <View style={styles.card}>
        <Text style={styles.text}>
          {Platform.OS === 'android'
            ? "Install the newest APK to read names. An app update alone doesn't add it."
            : 'Names are read on your Android phone. The ones you match there show up here.'}
        </Text>
      </View>
    );
  }
  if (siteTracking && usageAccess) return null;
  return (
    <View style={styles.card}>
      {siteTracking ? null : (
        <>
          <Text style={styles.text}>
            Turn on "Recupero app & website watcher" in Accessibility, so names can be read.
          </Text>
          <Text style={styles.hint}>
            If Android says "Restricted setting", open Recupero's App info, tap ⋮, then Allow restricted settings.
          </Text>
          <Button
            size="sm"
            onPress={() => AppUsage?.openAccessibilitySettings()}
          >
            Open accessibility settings
          </Button>
        </>
      )}
      {usageAccess ? null : (
        <>
          <Text style={styles.text}>Turn on Usage access, so the time can be counted.</Text>
          <Button
            size="sm"
            onPress={() => AppUsage?.openPermissionSettings()}
          >
            Open usage access
          </Button>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.bg.primary, borderRadius: 12, padding: 14, gap: 10 },
  text: { color: Colors.text.secondary, fontSize: 14, lineHeight: 20 },
  hint: { color: Colors.text.muted, fontSize: 12, lineHeight: 17 },
});
