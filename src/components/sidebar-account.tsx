import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native';
import { useSyncIndicator } from '../hooks/use-sync-indicator';
import { useCloudSyncStore } from '../store/cloud-sync-store';
import { canSignIn } from '../utils/cloud-auth';
import { describeSyncIndicator, type SyncIndicator } from '../utils/cloud-sync-status';
import { Colors } from '../utils/colors';
import { formatTime } from '../utils/time-utils';
import { Text } from './text';

interface SidebarAccountProps {
  /** Labelled sidebar; false on the icon-only rail, which shows just the avatar and its status dot */
  labels: boolean;
  onPress: () => void;
}

const DOT_COLORS: Record<SyncIndicator, string> = {
  hidden: Colors.text.faint,
  waiting: Colors.status.info,
  syncing: Colors.status.info,
  synced: Colors.cooldown.green,
  failed: Colors.status.dangerLight,
};

/** Bottom of the web sidebar: your Google account and how cloud sync stands. Opens Settings › Cloud sync. */
export function SidebarAccount({ labels, onPress }: SidebarAccountProps) {
  const user = useCloudSyncStore(state => state.user);
  const lastSyncAt = useCloudSyncStore(state => state.lastSyncAt);
  const { indicator, now } = useSyncIndicator(true);
  if (!canSignIn) return null;
  const name = user?.displayName ?? user?.email ?? '';
  const status = user ? describeSyncIndicator(indicator, lastSyncAt, now, formatTime) : 'Sign in to sync';
  return (
    <Pressable
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.row,
        !labels && styles.rowRail,
        hovered && styles.hover,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={user ? `${name}, ${status}` : status}
      {...(!labels ? { title: user ? `${name} · ${status}` : status } : null)}
    >
      <View style={styles.avatarWrap}>
        {user?.photoURL ? (
          <Image
            source={{ uri: user.photoURL }}
            style={styles.avatar}
          />
        ) : (
          <View style={[styles.avatar, styles.avatarEmpty]}>
            {user ? (
              <Text style={styles.initial}>{name.slice(0, 1).toUpperCase()}</Text>
            ) : (
              <Ionicons
                name="person-outline"
                size={18}
                color={Colors.text.muted}
              />
            )}
          </View>
        )}
        {user && !labels && (
          <View style={[styles.badge, { backgroundColor: DOT_COLORS[indicator] }]}>
            {indicator === 'syncing' && (
              <ActivityIndicator
                size={8}
                color={Colors.text.primary}
              />
            )}
          </View>
        )}
      </View>
      {labels && (
        <View style={styles.text}>
          {user && (
            <Text
              style={styles.name}
              numberOfLines={1}
            >
              {name}
            </Text>
          )}
          <View style={styles.statusRow}>
            {user &&
              (indicator === 'syncing' ? (
                <ActivityIndicator
                  size={10}
                  color={Colors.status.info}
                />
              ) : (
                <View style={[styles.dot, { backgroundColor: DOT_COLORS[indicator] }]} />
              ))}
            <Text
              style={[styles.status, !user && styles.signIn]}
              numberOfLines={1}
            >
              {status}
            </Text>
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    marginTop: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 6,
    borderRadius: 12,
  },
  rowRail: { justifyContent: 'center' },
  hover: { backgroundColor: Colors.bg.card },
  pressed: { opacity: 0.72 },
  avatarWrap: { position: 'relative' },
  avatar: { width: 36, height: 36, borderRadius: 18 },
  avatarEmpty: { backgroundColor: Colors.bg.input, alignItems: 'center', justifyContent: 'center' },
  initial: { color: Colors.text.primary, fontSize: 15, fontWeight: '700' },
  badge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.bg.darker,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, minWidth: 0 },
  name: { color: Colors.text.primary, fontSize: 14, fontWeight: '700' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  status: { flex: 1, color: Colors.text.muted, fontSize: 12 },
  signIn: { fontSize: 13, fontWeight: '600' },
});
