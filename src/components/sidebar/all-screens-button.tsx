import { Ionicons } from '@expo/vector-icons';
import * as Updates from 'expo-updates';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSidebarUiStore } from '../../store/sidebar-ui-store';
import { Colors } from '../../utils/colors';
import { Text } from '../text';

/** Pinned under the phone rail: opens every screen, hidden ones too. A red dot means an update is ready. */
export function AllScreensButton({ showName, onPress }: { showName: boolean; onPress: () => void }) {
  const openPanel = useSidebarUiStore(state => state.openPanel);
  const { isUpdatePending } = Updates.useUpdates();
  return (
    <Pressable
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}
      onPress={onPress}
      onLongPress={() => openPanel('edit')}
      accessibilityRole="button"
      accessibilityLabel={isUpdatePending ? 'All screens, update ready' : 'All screens'}
    >
      <View>
        <Ionicons
          name="apps"
          size={22}
          color={Colors.text.muted}
        />
        {isUpdatePending && <View style={styles.dot} />}
      </View>
      {showName && (
        <Text
          style={styles.label}
          numberOfLines={1}
          maxFontSizeMultiplier={1.1}
        >
          All
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: { width: 52, height: 48, borderRadius: 11, alignItems: 'center', justifyContent: 'center', gap: 2 },
  pressed: { opacity: 0.7 },
  label: { color: Colors.text.muted, fontSize: 10.5, fontWeight: '600' },
  dot: {
    position: 'absolute',
    top: -3,
    right: -5,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: Colors.cooldown.red,
  },
});
