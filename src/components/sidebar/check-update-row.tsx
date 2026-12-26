import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { type UpdateStatus, useCheckUpdate } from '../../hooks/use-check-update';
import { Colors } from '../../utils/colors';
import { Text } from '../text';

const UPDATE_LABELS: Record<UpdateStatus, string> = {
  idle: 'Check for updates',
  checking: 'Checking…',
  downloading: 'Downloading…',
  ready: 'Update ready · restart',
  restarting: 'Restarting…',
  upToDate: 'Up to date',
  error: 'Update failed · retry',
};

/** At the end of All screens: looks for an app update and shows how it goes in place. */
export function CheckUpdateRow() {
  const { status, isReady, unavailable, busy, run } = useCheckUpdate();
  const label = isReady && !busy ? 'Update ready · restart' : UPDATE_LABELS[status];
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed, unavailable && styles.disabled]}
      onPress={run}
      disabled={busy || unavailable}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {busy ? (
        <ActivityIndicator
          size="small"
          color={Colors.text.primary}
        />
      ) : (
        <Ionicons
          name={status === 'upToDate' ? 'checkmark-circle-outline' : 'cloud-download-outline'}
          size={21}
          color={Colors.text.secondary}
        />
      )}
      <Text
        style={styles.label}
        numberOfLines={1}
      >
        {label}
      </Text>
      {isReady && !busy && <View style={styles.dot} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    height: 48,
    marginTop: 16,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
  },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.5 },
  label: { flex: 1, color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: Colors.cooldown.red },
});
