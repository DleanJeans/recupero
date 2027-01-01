import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useCloudSyncStore } from '../store/cloud-sync-store';
import type { RootStackParamList } from '../types/navigation';
import type { SyncIndicator as SyncIndicatorState } from '../utils/cloud-sync-status';
import { Colors } from '../utils/colors';

export const SYNC_LABELS = {
  hidden: '',
  waiting: 'Changes waiting to sync',
  syncing: 'Syncing',
  synced: 'Synced',
  failed: 'Sync failed',
} as const;

interface SyncIconProps {
  indicator: Exclude<SyncIndicatorState, 'hidden'>;
  size?: number;
}

/**
 * The sync state as a small cloud: waiting (dot), syncing (spinner, with an up arrow only while something is
 * being sent, a down arrow otherwise), synced (check, green) or failed (red)
 */
export function SyncIcon({ indicator, size = 17 }: SyncIconProps) {
  const sending = useCloudSyncStore(s => s.progress?.phase === 'uploading');
  const color =
    indicator === 'synced'
      ? Colors.cooldown.green
      : indicator === 'failed'
        ? Colors.status.dangerLight
        : Colors.text.muted;
  const icon =
    indicator === 'synced'
      ? 'cloud-done-outline'
      : indicator === 'failed'
        ? 'cloud-offline-outline'
        : indicator === 'syncing'
          ? sending
            ? 'cloud-upload-outline'
            : 'cloud-download-outline'
          : 'cloud-outline';
  return (
    <View style={[styles.icon, { width: size, height: size }]}>
      {indicator === 'syncing' && (
        <ActivityIndicator
          size={size + 9}
          color={Colors.status.info}
          style={styles.spinner}
        />
      )}
      <Ionicons
        name={icon}
        size={indicator === 'syncing' ? size - 5 : size}
        color={color}
      />
      {indicator === 'waiting' && <View style={styles.dot} />}
    </View>
  );
}

/** The cloud on its own in the tab header, for when the balance (which carries it) is turned off */
export function SyncIndicatorButton({ indicator }: { indicator: SyncIconProps['indicator'] }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  return (
    <Pressable
      style={styles.button}
      onPress={() => navigation.navigate('Settings', { tab: 'general' })}
      accessibilityRole="button"
      accessibilityLabel={SYNC_LABELS[indicator]}
      hitSlop={6}
    >
      <SyncIcon indicator={indicator} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  icon: { alignItems: 'center', justifyContent: 'center' },
  spinner: { position: 'absolute' },
  dot: {
    position: 'absolute',
    top: 1,
    right: -1,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.status.info,
  },
  button: { width: 28, height: 30, alignItems: 'center', justifyContent: 'center' },
});
