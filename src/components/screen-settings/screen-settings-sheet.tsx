import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardVisible } from '../../hooks/use-keyboard-visible';
import type { ScreenSettingsId } from '../../store/screen-settings-store';
import { Colors } from '../../utils/colors';
import { AppModal } from '../app-modal';
import { Button } from '../button';
import { Text } from '../text';
import { FloatingTimerSection } from './floating-timer-section';
import { JournalSection } from './journal-section';
import { ReminderToastSection } from './reminder-toast-section';
import { ShoppingDefaultsSection } from './shopping-defaults-section';
import { ShoppingTimerAppSection } from './shopping-timer-app-section';

const TITLES: Record<ScreenSettingsId, string> = {
  shopping: 'Shopping settings',
  timer: 'Timer settings',
  reminders: 'Reminder settings',
  journal: 'Journal settings',
};

interface ScreenSettingsSheetProps {
  id: ScreenSettingsId;
  onClose: () => void;
}

/** Bottom sheet with the settings only this screen uses. Docks to the top while the keyboard shows. */
export function ScreenSettingsSheet({ id, onClose }: ScreenSettingsSheetProps) {
  const insets = useSafeAreaInsets();
  const keyboardUp = useKeyboardVisible();
  return (
    <AppModal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, keyboardUp && styles.overlayTop]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close"
        />
        <View style={[styles.sheet, keyboardUp && [styles.sheetTop, { paddingTop: insets.top }]]}>
          <View style={styles.header}>
            <Text
              style={styles.title}
              numberOfLines={1}
            >
              {TITLES[id]}
            </Text>
            <Button
              variant="icon"
              onPress={onClose}
              accessibilityLabel="Close"
            >
              <Ionicons
                name="close"
                size={22}
                color={Colors.text.muted}
              />
            </Button>
          </View>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={{ paddingBottom: 20 + (keyboardUp ? 0 : insets.bottom) }}
            keyboardShouldPersistTaps="handled"
          >
            {id === 'shopping' && (
              <>
                <ShoppingTimerAppSection />
                <ShoppingDefaultsSection />
              </>
            )}
            {id === 'timer' && <FloatingTimerSection />}
            {id === 'reminders' && <ReminderToastSection />}
            {id === 'journal' && <JournalSection />}
          </ScrollView>
        </View>
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  overlayTop: { justifyContent: 'flex-start' },
  sheet: {
    backgroundColor: Colors.bg.darker,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
  },
  sheetTop: {
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    maxHeight: '55%',
  },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8, paddingTop: 10 },
  title: { flex: 1, minWidth: 0, color: Colors.text.primary, fontSize: 18, fontWeight: '700' },
  scroll: { flexGrow: 0, flexShrink: 1 },
});
