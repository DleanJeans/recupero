import React, { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Text } from '../../../components/text';
import type { JournalLinkType } from '../../../types/journal';
import { Colors } from '../../../utils/colors';
import { JOURNAL_TYPE_LABELS, type JournalPickerItem } from '../../../utils/journal-ref-utils';
import { LINK_TYPE_EMOJIS } from '../../../utils/metadata-link-utils';
import { KeepFocusView } from './keep-focus-view';

const ROW_HEIGHT = 44;
const SHOWN_ROWS = 4;
const CREATE_TYPES: ReadonlyArray<{ type: JournalLinkType; color: string; background: string }> = [
  { type: 'person', color: '#fbcfe3', background: '#3d2032' },
  { type: 'task', color: '#bbf7d0', background: '#173524' },
  { type: 'behavior', color: '#fde28e', background: '#392c0d' },
];

interface JournalLinkListProps {
  items: JournalPickerItem[];
  /** Row picked with the arrow keys. */
  selectedIndex: number;
  /** Name for the Create buttons. Undefined hides them. */
  createName?: string;
  onPick: (item: JournalPickerItem) => void;
  onCreate?: (type: JournalLinkType, name: string) => void;
  /** Rows shown before the list scrolls. */
  rows?: number;
}

/** The list while an "@" is typed, right above the toolbar so the keyboard stays open. */
export function JournalLinkList({
  items,
  selectedIndex,
  createName,
  onPick,
  onCreate,
  rows = SHOWN_ROWS,
}: JournalLinkListProps) {
  const scroll = useRef<ScrollView>(null);
  useEffect(() => {
    scroll.current?.scrollTo({ y: Math.max(0, selectedIndex - rows + 1) * ROW_HEIGHT, animated: false });
  }, [selectedIndex, rows]);

  return (
    <KeepFocusView style={styles.wrap}>
      <ScrollView
        ref={scroll}
        style={[styles.list, { maxHeight: ROW_HEIGHT * rows }]}
        keyboardShouldPersistTaps="always"
      >
        {items.map((item, index) => (
          <Pressable
            key={`${item.type}/${item.id}`}
            style={({ pressed }) => [styles.row, (pressed || index === selectedIndex) && styles.rowSelected]}
            onPress={() => onPick(item)}
            accessibilityRole="button"
            accessibilityLabel={`${item.shown ?? item.label}, ${item.hint}`}
          >
            <View style={styles.icon}>
              <AppIcon
                value={item.icon ?? ''}
                size={20}
                fallback={LINK_TYPE_EMOJIS[item.type]}
              />
            </View>
            <Text
              style={styles.name}
              numberOfLines={1}
            >
              {item.shown ?? item.label}
            </Text>
            <Text
              style={styles.hint}
              numberOfLines={1}
            >
              {item.hint}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      {createName ? (
        <View style={styles.create}>
          <Text
            style={styles.createTitle}
            numberOfLines={1}
          >
            {`Create "${createName}" as`}
          </Text>
          <View style={styles.createRow}>
            {CREATE_TYPES.map(({ type, color, background }) => (
              <Pressable
                key={type}
                style={({ pressed }) => [
                  styles.createButton,
                  { backgroundColor: background },
                  pressed && styles.createPressed,
                ]}
                onPress={() => onCreate?.(type, createName)}
                accessibilityRole="button"
                accessibilityLabel={`Create ${createName} as a ${type}`}
              >
                <Text
                  style={[styles.createLabel, { color }]}
                  numberOfLines={1}
                >
                  {`${LINK_TYPE_EMOJIS[type]} ${JOURNAL_TYPE_LABELS[type]}`}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </KeepFocusView>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: Colors.bg.darker, borderTopWidth: 1, borderTopColor: Colors.border.default },
  list: { flexGrow: 0 },
  row: { height: ROW_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  rowSelected: { backgroundColor: Colors.bg.input },
  icon: { width: 26, alignItems: 'center' },
  name: { flex: 1, color: Colors.text.primary, fontSize: 15 },
  hint: { color: Colors.text.muted, fontSize: 12, flexShrink: 0 },
  create: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 7,
    borderTopWidth: 1,
    borderTopColor: Colors.border.default,
  },
  createTitle: { color: Colors.text.secondary, fontSize: 13 },
  createRow: { flexDirection: 'row', gap: 8 },
  createButton: { flex: 1, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  createPressed: { opacity: 0.7 },
  createLabel: { fontSize: 13, fontWeight: '600' },
});
