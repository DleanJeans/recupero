import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppModal } from '../../../components/app-modal';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { useKeyboardVisible } from '../../../hooks/use-keyboard-visible';
import type { BehaviorEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';

interface FoodSheetFrameProps {
  title: string;
  subtitle?: string;
  /** Subtitle in yellow, e.g. a food at its last day. */
  warn?: boolean;
  behavior?: BehaviorEntry;
  onClose: () => void;
  children: React.ReactNode;
}

/** Bottom sheet for one food: icon, name and a close button above its content. Moves to the top for the keyboard. */
export function FoodSheetFrame({ title, subtitle, warn, behavior, onClose, children }: FoodSheetFrameProps) {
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
        <View
          style={[
            styles.sheet,
            { paddingBottom: 16 + insets.bottom },
            keyboardUp && [styles.sheetTop, { paddingTop: 12 + insets.top }],
          ]}
        >
          <View style={styles.header}>
            {behavior && (
              <BehaviorIcon
                behavior={behavior}
                size={34}
              />
            )}
            <View style={styles.headerText}>
              <Text
                style={styles.title}
                numberOfLines={2}
              >
                {title}
              </Text>
              {subtitle ? <Text style={[styles.subtitle, warn && styles.warn]}>{subtitle}</Text> : null}
            </View>
            <Button
              variant="icon"
              onPress={onClose}
              accessibilityLabel="Close"
            >
              <Ionicons
                name="close"
                size={22}
                color={Colors.text.secondary}
              />
            </Button>
          </View>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            {children}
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
    maxHeight: '88%',
    backgroundColor: Colors.bg.card,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingTop: 16,
  },
  sheetTop: {
    maxHeight: '58%',
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    paddingBottom: 12,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 12 },
  headerText: { flex: 1, minWidth: 0 },
  title: { color: Colors.text.primary, fontSize: 19, fontWeight: '700' },
  subtitle: { color: Colors.text.light, fontSize: 13, marginTop: 1 },
  warn: { color: Colors.type.neutral },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 4, gap: 14 },
});
