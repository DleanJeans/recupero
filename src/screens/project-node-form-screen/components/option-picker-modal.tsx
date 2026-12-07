import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullScreenModal } from '../../../components/full-screen-modal';
import { Text, TextInput } from '../../../components/text';
import { capitalizeFirst } from '../../../utils/behavior-group-utils';
import { Colors } from '../../../utils/colors';

export interface PickerOption {
  id: string;
  label: string;
  emoji?: string;
  /** Drawn in place of `emoji`, e.g. a task's own icon. */
  leading?: React.ReactNode;
  subtitle?: string;
}

interface OptionPickerModalProps {
  title: string;
  options: PickerOption[];
  emptyText: string;
  onPick: (id: string) => void;
  /** When set, typing text that matches no option shows a "Create" row that makes one and returns its id. */
  onCreate?: (name: string) => string | undefined;
  /** Noun for the Create row, e.g. "task". */
  createNoun?: string;
  /** Text the search starts with, e.g. the node title. */
  initialQuery?: string;
  onClose: () => void;
}

/** Full-screen searchable list for picking one task, checklist, field or node. */
export function OptionPickerModal({
  title,
  options,
  emptyText,
  onPick,
  onCreate,
  createNoun = 'item',
  initialQuery = '',
  onClose,
}: OptionPickerModalProps) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState(initialQuery);
  const filtered = useMemo(() => {
    const lower = query.trim().toLowerCase();
    if (!lower) return options;
    return options.filter(
      option => option.label.toLowerCase().includes(lower) || option.subtitle?.toLowerCase().includes(lower),
    );
  }, [options, query]);

  const trimmedQuery = query.trim();
  const canCreate =
    onCreate != null &&
    trimmedQuery.length > 0 &&
    !options.some(option => option.label.trim().toLowerCase() === trimmedQuery.toLowerCase());

  const handleCreate = () => {
    const id = onCreate?.(capitalizeFirst(trimmedQuery));
    if (id) onPick(id);
  };

  return (
    <FullScreenModal
      title={title}
      onClose={onClose}
    >
      {(options.length > 8 || onCreate != null) && (
        <TextInput
          style={styles.search}
          value={query}
          onChangeText={setQuery}
          placeholder={onCreate ? `Search or type a new ${createNoun}` : 'Search'}
          placeholderTextColor={Colors.text.faint}
        />
      )}
      <FlatList
        data={filtered}
        keyExtractor={item => item.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 + insets.bottom }}
        ListHeaderComponent={
          canCreate ? (
            <Pressable
              style={styles.row}
              onPress={handleCreate}
              accessibilityRole="button"
              accessibilityLabel={`Create ${createNoun} ${trimmedQuery}`}
            >
              <Text style={[styles.emoji, styles.createPlus]}>＋</Text>
              <View style={styles.text}>
                <Text
                  style={styles.create}
                  numberOfLines={1}
                >
                  Create "{capitalizeFirst(trimmedQuery)}"
                </Text>
              </View>
            </Pressable>
          ) : null
        }
        ListEmptyComponent={canCreate ? null : <Text style={styles.empty}>{emptyText}</Text>}
        renderItem={({ item }) => (
          <Pressable
            style={styles.row}
            onPress={() => onPick(item.id)}
            accessibilityRole="button"
          >
            {item.leading ? (
              <View style={styles.leading}>{item.leading}</View>
            ) : item.emoji ? (
              <Text style={styles.emoji}>{item.emoji}</Text>
            ) : null}
            <View style={styles.text}>
              <Text
                style={styles.label}
                numberOfLines={1}
              >
                {item.label}
              </Text>
              {item.subtitle ? (
                <Text
                  style={styles.subtitle}
                  numberOfLines={1}
                >
                  {item.subtitle}
                </Text>
              ) : null}
            </View>
          </Pressable>
        )}
      />
    </FullScreenModal>
  );
}

const styles = StyleSheet.create({
  search: {
    height: 44,
    marginHorizontal: 16,
    marginBottom: 10,
    color: Colors.text.primary,
    backgroundColor: Colors.bg.input,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border.default,
  },
  emoji: { fontSize: 22, width: 30, textAlign: 'center' },
  text: { flex: 1, minWidth: 0 },
  label: { color: Colors.text.primary, fontSize: 15 },
  leading: { width: 30, alignItems: 'center', justifyContent: 'center' },
  createPlus: { color: Colors.type.desirable },
  create: { color: Colors.type.desirable, fontSize: 15, fontWeight: '600' },
  subtitle: { color: Colors.text.muted, fontSize: 12, marginTop: 2 },
  empty: { color: Colors.text.muted, fontSize: 14, textAlign: 'center', marginTop: 40 },
});
