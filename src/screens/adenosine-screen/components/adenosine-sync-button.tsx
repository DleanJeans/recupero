import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useHealthStore } from '../../../store/health-store';
import { Colors } from '../../../utils/colors';
import { isGoogleHealthAvailable } from '../../../utils/google-health-auth';
import { syncGoogleHealth } from '../../../utils/google-health-sync';
import { formatTime } from '../../../utils/time-utils';

interface AdenosineSyncButtonProps {
  /** Called as it's pressed, before the sync starts. */
  onSyncPress: () => void;
}

/** Fitbit's Sync now and when it last synced, for the top bar. Nothing until Fitbit is connected. */
export function AdenosineSyncButton({ onSyncPress }: AdenosineSyncButtonProps) {
  const connected = useHealthStore(state => state.tokens != null);
  const syncing = useHealthStore(state => state.syncing);
  const lastSyncAt = useHealthStore(state => state.lastSyncAt);
  const failed = useHealthStore(state => state.lastError != null);
  if (!connected || !isGoogleHealthAvailable()) return null;
  // The reason is in the Fitbit row of the Sleeps tab
  const status = failed ? 'Sync failed' : lastSyncAt ? `Synced ${formatTime(lastSyncAt)}` : 'Not synced yet';

  return (
    <Pressable
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      onPress={() => {
        onSyncPress();
        syncGoogleHealth({ force: true });
      }}
      disabled={syncing}
      accessibilityRole="button"
      accessibilityLabel={`Sync Fitbit now. ${status}`}
      accessibilityState={{ busy: syncing }}
    >
      <View style={styles.texts}>
        <Text
          style={styles.action}
          numberOfLines={1}
        >
          {syncing ? 'Syncing…' : 'Sync now'}
        </Text>
        <Text
          style={[styles.status, failed && styles.failed]}
          numberOfLines={1}
        >
          {status}
        </Text>
      </View>
      {syncing ? (
        <ActivityIndicator
          size={20}
          color={Colors.type.desirable}
        />
      ) : (
        <Ionicons
          name="sync-outline"
          size={20}
          color={Colors.type.desirable}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, paddingHorizontal: 8, flexShrink: 0 },
  pressed: { opacity: 0.7 },
  texts: { alignItems: 'flex-end' },
  action: { color: Colors.type.desirable, fontSize: 14, fontWeight: '700' },
  status: { color: Colors.text.muted, fontSize: 11 },
  failed: { color: Colors.status.dangerLight },
});
