import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppModal } from '../../../components/app-modal';
import { Text } from '../../../components/text';
import { useKeyboardVisible } from '../../../hooks/use-keyboard-visible';
import { useLinkTargets } from '../../../hooks/use-link-targets';
import { Colors } from '../../../utils/colors';
import { getJournalWordItems, type JournalLinkOptions, type JournalPickerItem } from '../../../utils/journal-ref-utils';
import { JournalLinkList } from './journal-link-list';

const ROWS = 6;

interface JournalWordSheetProps {
  word: string;
  /** The page, for who is already on it. */
  text: string;
  options: JournalLinkOptions;
  onPick: (item: JournalPickerItem) => void;
  onClose: () => void;
}

/** Searches everyone and everything for what a word stands for. */
export function JournalWordSheet({ word, text, options, onPick, onClose }: JournalWordSheetProps) {
  const insets = useSafeAreaInsets();
  const keyboardUp = useKeyboardVisible();
  const targets = useLinkTargets();
  const [search, setSearch] = useState('');
  const items = getJournalWordItems(word, search, text, targets, options, true);
  return (
    <AppModal
      visible
      transparent
      animationType="slide"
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
            keyboardUp ? [styles.sheetTop, { paddingTop: 12 + insets.top }] : { paddingBottom: 12 + insets.bottom },
          ]}
        >
          <Text
            style={styles.title}
            numberOfLines={1}
          >
            {`Link “${word}” to`}
          </Text>
          <TextInput
            style={styles.input}
            value={search}
            onChangeText={setSearch}
            placeholder="Search people, tasks, behaviors"
            placeholderTextColor={Colors.text.faint}
            autoCorrect={false}
          />
          <View style={styles.list}>
            <JournalLinkList
              items={items}
              selectedIndex={-1}
              rows={ROWS}
              onPick={onPick}
            />
          </View>
        </View>
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  overlayTop: { justifyContent: 'flex-start' },
  sheet: {
    backgroundColor: Colors.bg.card,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingTop: 12,
    gap: 8,
    maxHeight: '80%',
  },
  sheetTop: {
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    paddingBottom: 8,
    maxHeight: '60%',
  },
  title: { color: Colors.text.primary, fontSize: 16, fontWeight: '700', paddingHorizontal: 14 },
  input: {
    marginHorizontal: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: Colors.bg.input,
    color: Colors.text.primary,
    fontSize: 15,
  },
  list: { flexShrink: 1 },
});
