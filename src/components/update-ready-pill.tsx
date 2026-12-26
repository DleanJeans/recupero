import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Platform, Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { useNavLayout } from '../hooks/use-nav-layout';
import { useUpdateReady } from '../hooks/use-update-ready';
import { useSettingsStore } from '../store/settings-store';
import { useSidebarStore } from '../store/sidebar-store';
import { Colors } from '../utils/colors';
import { timerPillInSidebar } from '../utils/nav-layout-utils';
import { shouldShowUpdatePill } from '../utils/update-flow-utils';
import { Text } from './text';

/**
 * Floats over the bottom of the page once an OTA update has downloaded, so it can be applied with one tap
 * (off by default on the phone, see Settings > Updates). Also checks for updates when the app returns to the
 * foreground.
 */
export function UpdateReadyPill({ style, sidebar }: { style?: StyleProp<ViewStyle>; sidebar?: 'rail' | 'full' }) {
  const sidebarOpen = useSidebarStore(state => state.open);
  const inSidebar = timerPillInSidebar(useNavLayout(), Platform.OS === 'web', sidebarOpen);
  const showUpdatePill = useSettingsStore(state => state.showUpdatePill);
  // Runs even while the pill is hidden: it also downloads new updates when the app comes back to the foreground.
  const { isReady, isReloading, reload } = useUpdateReady();

  if (!shouldShowUpdatePill(isReady, showUpdatePill, Platform.OS === 'web')) return null;
  // On wide web windows the pill lives in the sidebar (see SideNav), not floating over the page.
  if (inSidebar && !sidebar) return null;

  return (
    <View
      style={[sidebar ? styles.sideWrap : styles.wrap, style]}
      pointerEvents="box-none"
    >
      <Pressable
        style={({ pressed }) => [styles.pill, sidebar && styles.sidePill, pressed && styles.pressed]}
        {...(sidebar === 'rail' ? { title: 'Update ready · tap to restart' } : null)}
        onPress={reload}
        disabled={isReloading}
        accessibilityRole="button"
        accessibilityLabel="Update ready, restart to apply"
      >
        <Ionicons
          name="cloud-download-outline"
          size={15}
          color={Colors.text.primary}
        />
        {sidebar !== 'rail' && (
          <Text
            style={styles.text}
            numberOfLines={1}
          >
            {isReloading ? 'Restarting…' : sidebar ? 'Update ready' : 'Update ready · tap to restart'}
          </Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    paddingTop: 0,
  },
  sideWrap: { alignSelf: 'stretch' },
  sidePill: { justifyContent: 'center', paddingHorizontal: 10 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: Colors.bg.elevated,
  },
  pressed: { opacity: 0.8 },
  text: { color: Colors.text.primary, fontSize: 13, fontWeight: '600' },
});
