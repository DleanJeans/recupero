import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardVisible } from '../hooks/use-keyboard-visible';
import { useIsWide } from '../hooks/use-wide-layout';
import { Colors } from '../utils/colors';
import { AppModal } from './app-modal';
import { Button } from './button';
import { Text } from './text';

/** Widest a sheet grows on wide windows. */
const SHEET_MAX_WIDTH = 440;

interface SheetDialogProps {
  title: string;
  /** Grey line under the title. */
  hint?: string;
  onClose: () => void;
  children: React.ReactNode;
}

/** A bottom sheet with a title and a close button. Docks to the top over the keyboard; a centred card on wide windows. */
export function SheetDialog({ title, hint, onClose, children }: SheetDialogProps) {
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const keyboardUp = useKeyboardVisible();
  return (
    <AppModal
      visible
      transparent
      animationType={wide ? 'fade' : 'slide'}
      statusBarTranslucent
      wideMaxWidth={SHEET_MAX_WIDTH}
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, wide && styles.overlayWide, keyboardUp && styles.overlayTop]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close"
        />
        <View
          style={[
            styles.sheet,
            { paddingBottom: 16 + (wide || keyboardUp ? 0 : insets.bottom) },
            wide && styles.sheetWide,
            keyboardUp && [styles.sheetTop, { paddingTop: 12 + insets.top }],
          ]}
        >
          <View style={styles.header}>
            <Text
              style={styles.title}
              numberOfLines={1}
            >
              {title}
            </Text>
            <Button
              variant="icon"
              onPress={onClose}
              accessibilityLabel="Close"
            >
              <Ionicons
                name="close"
                size={24}
                color={Colors.text.light}
              />
            </Button>
          </View>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            {hint ? <Text style={styles.hint}>{hint}</Text> : null}
            {children}
          </ScrollView>
        </View>
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  overlayWide: { justifyContent: 'center' },
  overlayTop: { justifyContent: 'flex-start' },
  sheet: {
    maxHeight: '80%',
    backgroundColor: Colors.bg.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 12,
  },
  sheetWide: { borderRadius: 18 },
  sheetTop: {
    maxHeight: '58%',
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 6, minHeight: 44 },
  title: { flex: 1, color: Colors.text.primary, fontSize: 20, fontWeight: '700' },
  scroll: { flexGrow: 0 },
  content: { paddingHorizontal: 16, paddingTop: 4, gap: 12 },
  hint: { color: Colors.text.light, fontSize: 14, lineHeight: 20 },
});
