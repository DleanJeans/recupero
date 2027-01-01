import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import type { JournalPickerItem } from '../../../utils/journal-ref-utils';
import { JournalLinkList } from './journal-link-list';
import { KeepFocusView } from './keep-focus-view';

interface JournalWordListProps {
  /** The selected words. */
  word: string;
  items: JournalPickerItem[];
  onPick: (item: JournalPickerItem) => void;
  onSearch: () => void;
  onClose: () => void;
}

/** What the selected words can be linked to, above the toolbar so they stay selected. */
export function JournalWordList({ word, items, onPick, onSearch, onClose }: JournalWordListProps) {
  return (
    <View>
      <KeepFocusView style={styles.head}>
        <Text
          style={styles.title}
          numberOfLines={1}
        >
          {`Link “${word}” to`}
        </Text>
        <Pressable
          style={styles.button}
          onPress={onSearch}
          accessibilityRole="button"
          accessibilityLabel="Search"
        >
          <Ionicons
            name="search"
            size={18}
            color={Colors.text.secondary}
          />
        </Pressable>
        <Pressable
          style={styles.button}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <Ionicons
            name="close"
            size={20}
            color={Colors.text.secondary}
          />
        </Pressable>
      </KeepFocusView>
      <JournalLinkList
        items={items}
        selectedIndex={-1}
        onPick={onPick}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 4,
    backgroundColor: Colors.bg.darker,
    borderTopWidth: 1,
    borderTopColor: Colors.border.default,
  },
  title: { flex: 1, color: Colors.text.muted, fontSize: 12 },
  button: { width: 40, height: 36, alignItems: 'center', justifyContent: 'center' },
});
