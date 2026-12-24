import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppModal } from '../../../components/app-modal';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';

export interface JournalSheetAction {
  label: string;
  onPress: () => void;
  primary?: boolean;
}

interface JournalLinkSheetProps {
  title: string;
  hint: string;
  actions: JournalSheetAction[];
  onClose: () => void;
}

/** What to do with a linked name that was tapped in the page. */
export function JournalLinkSheet({ title, hint, actions, onClose }: JournalLinkSheetProps) {
  const insets = useSafeAreaInsets();
  return (
    <AppModal
      visible
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close"
        />
        <View style={[styles.sheet, { paddingBottom: 16 + insets.bottom }]}>
          <Text
            style={styles.title}
            numberOfLines={2}
          >
            {title}
          </Text>
          <Text style={styles.hint}>{hint}</Text>
          {actions.map(action => (
            <Button
              key={action.label}
              variant={action.primary ? 'primary' : 'secondary'}
              onPress={() => {
                onClose();
                action.onPress();
              }}
            >
              {action.label}
            </Button>
          ))}
        </View>
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    backgroundColor: Colors.bg.card,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    padding: 16,
    gap: 10,
  },
  title: { color: Colors.text.primary, fontSize: 18, fontWeight: '700' },
  hint: { color: Colors.text.muted, fontSize: 13, marginTop: -4, marginBottom: 4 },
});
