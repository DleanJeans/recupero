import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useBrowserExtensionStore } from '../store/browser-extension-store';
import { isExtensionOutdated } from '../utils/browser-extension-utils';
import { Colors } from '../utils/colors';
import { Text } from './text';

interface ExtensionOutdatedNoticeProps {
  /** Labelled sidebar; false on the icon-only rail, which shows just the icon */
  labels: boolean;
  onPress: () => void;
}

/** Web sidebar, above the account: shown while the browser extension answers but is an older version. */
export function ExtensionOutdatedNotice({ labels, onPress }: ExtensionOutdatedNoticeProps) {
  const version = useBrowserExtensionStore(state => state.version);
  if (!isExtensionOutdated(version)) return null;
  return (
    <Pressable
      style={[styles.row, !labels && styles.rowRail]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Browser extension is outdated. Open Settings to update it."
      {...(!labels ? { title: 'Browser extension outdated' } : null)}
    >
      <Ionicons
        name="warning-outline"
        size={18}
        color={Colors.energy}
      />
      {labels && (
        <Text
          style={styles.text}
          numberOfLines={1}
        >
          Extension outdated
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 8 },
  rowRail: { justifyContent: 'center', paddingHorizontal: 0 },
  text: { flex: 1, color: Colors.energy, fontSize: 13, fontWeight: '600' },
});
