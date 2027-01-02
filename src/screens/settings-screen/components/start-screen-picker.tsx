import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullScreenModal } from '../../../components/full-screen-modal';
import { SidebarIcon } from '../../../components/sidebar/sidebar-icon';
import { Text } from '../../../components/text';
import { getSidebarScreen } from '../../../data/sidebar-screens';
import { useSettingsStore } from '../../../store/settings-store';
import { Colors } from '../../../utils/colors';
import { getStartScreenOptions, LAST_SCREEN } from '../../../utils/start-screen-utils';

const LAST_OPTION = { id: LAST_SCREEN, label: 'Last screen', icon: 'arrow-undo' } as const;

/** Picks the screen the app opens on. */
export function StartScreenPicker() {
  const insets = useSafeAreaInsets();
  const startScreen = useSettingsStore(state => state.startScreen);
  const setStartScreen = useSettingsStore(state => state.setStartScreen);
  const [open, setOpen] = useState(false);
  const selected = getSidebarScreen(startScreen) ?? LAST_OPTION;

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>START-UP SCREEN</Text>
      <Pressable
        style={({ pressed }) => [styles.row, styles.current, pressed && styles.pressed]}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
      >
        <SidebarIcon
          icon={selected.icon}
          size={20}
          color={Colors.text.secondary}
        />
        <Text
          style={styles.label}
          numberOfLines={1}
        >
          {selected.label}
        </Text>
        <Ionicons
          name="chevron-forward"
          size={18}
          color={Colors.text.faint}
        />
      </Pressable>
      {open && (
        <FullScreenModal
          title="Start-up screen"
          onClose={() => setOpen(false)}
        >
          <ScrollView contentContainerStyle={[styles.list, { paddingBottom: 16 + insets.bottom }]}>
            {[LAST_OPTION, ...getStartScreenOptions()].map(option => {
              const isSelected = option.id === selected.id;
              return (
                <Pressable
                  key={option.id}
                  style={({ pressed }) => [styles.row, styles.option, pressed && styles.pressed]}
                  onPress={() => {
                    setStartScreen(option.id);
                    setOpen(false);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                >
                  <SidebarIcon
                    icon={option.icon}
                    size={20}
                    color={Colors.text.secondary}
                  />
                  <Text
                    style={styles.label}
                    numberOfLines={1}
                  >
                    {option.label}
                  </Text>
                  {isSelected && (
                    <Ionicons
                      name="checkmark"
                      size={20}
                      color={Colors.status.success}
                    />
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </FullScreenModal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 24, marginHorizontal: 16 },
  sectionTitle: {
    color: Colors.text.faint,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginLeft: 4,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 12 },
  current: { backgroundColor: Colors.bg.card, borderRadius: 8 },
  list: { paddingHorizontal: 16, gap: 6 },
  option: { backgroundColor: Colors.bg.card, borderRadius: 8 },
  pressed: { opacity: 0.7 },
  label: { flex: 1, color: Colors.text.secondary, fontSize: 15 },
});
