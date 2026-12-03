import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullScreenModal } from '../../../components/full-screen-modal';
import { Text, TextInput } from '../../../components/text';
import { Colors } from '../../../utils/colors';

export interface PickerOption {
  id: string;
  label: string;
  emoji?: string;
  subtitle?: string;
}

interface OptionPickerModalProps {
  title: string;
  options: PickerOption[];
  emptyText: string;
  onPick: (id: string) => void;
  onClose: () => void;
}

/** Full-screen searchable list for picking one task, checklist, field or node. */
export function OptionPickerModal({ title, options, emptyText, onPick, onClose }: OptionPickerModalProps) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const lower = query.trim().toLowerCase();
    if (!lower) return options;
    return options.filter(
      option => option.label.toLowerCase().includes(lower) || option.subtitle?.toLowerCase().includes(lower),
    );
  }, [options, query]);

  return (
    <FullScreenModal
      title={title}
      onClose={onClose}
    >
      {options.length > 8 && (
        <TextInput
          style={styles.search}
          value={query}
          onChangeText={setQuery}
          placeholder="Search"
          placeholderTextColor={Colors.text.faint}
        />
      )}
      <FlatList
        data={filtered}
        keyExtractor={item => item.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 + insets.bottom }}
        ListEmptyComponent={<Text style={styles.empty}>{emptyText}</Text>}
        renderItem={({ item }) => (
          <Pressable
            style={styles.row}
            onPress={() => onPick(item.id)}
            accessibilityRole="button"
          >
            {item.emoji ? <Text style={styles.emoji}>{item.emoji}</Text> : null}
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
  subtitle: { color: Colors.text.muted, fontSize: 12, marginTop: 2 },
  empty: { color: Colors.text.muted, fontSize: 14, textAlign: 'center', marginTop: 40 },
});
