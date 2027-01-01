import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { AppModal } from '../../../components/app-modal';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Button } from '../../../components/button';
import { Text, TextInput } from '../../../components/text';
import { useActiveBehaviors } from '../../../hooks/use-active-behaviors';
import { useKeyboardVisible } from '../../../hooks/use-keyboard-visible';
import { useBehaviorStore } from '../../../store/behavior-store';
import type { BehaviorEntry, Category } from '../../../types/behavior';
import { computeBehaviorCounts } from '../../../utils/behavior-counts';
import { capitalizeFirst } from '../../../utils/behavior-group-utils';
import { Colors } from '../../../utils/colors';
import {
  filterStackSuggestions,
  rankStackSuggestions,
  type StackSuggestionGroup,
} from '../../../utils/stack-suggestion-utils';
import { StackPickerCategoryRow } from './stack-picker-category-row';

const GROUP_LABELS: Record<StackSuggestionGroup, string> = {
  stacked: 'Stacked before',
  category: 'Same category',
  other: 'Other behaviours',
};

type PickerRow =
  | { kind: 'header'; group: StackSuggestionGroup }
  | { kind: 'behavior'; behavior: BehaviorEntry }
  | { kind: 'category'; id: string; category: Category };

interface StackBehaviorPickerModalProps {
  visible: boolean;
  /** Behaviour being logged. When set, behaviours stacked with it before come first, then ones in its category. */
  behaviorId?: string;
  /** Behaviours already in the stack (and the one being logged), left out of the list. */
  excludeIds: string[];
  onClose: () => void;
  /** Single pick: called with the tapped behaviour. Ignored when `onPickMany` is set. */
  onPick?: (behaviorId: string) => void;
  /** Multi pick: rows get checkboxes and an Add button, which calls this with the ticked ids in tap order. */
  onPickMany?: (behaviorIds: string[]) => void;
  /** Multi pick: when set, a whole category can be ticked too. Its id is given with this in front. */
  categoryIdPrefix?: string;
  /** When set and the search text matches no behaviour exactly, a "Create" row makes a new one and returns its id. */
  onCreate?: (name: string) => string | undefined;
}

export function StackBehaviorPickerModal({
  visible,
  behaviorId,
  excludeIds,
  onClose,
  onPick,
  onPickMany,
  categoryIdPrefix,
  onCreate,
}: StackBehaviorPickerModalProps) {
  const keyboardUp = useKeyboardVisible();
  const behaviors = useActiveBehaviors();
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const categories = useBehaviorStore(state => state.categories);
  const multiple = onPickMany != null;

  const ranked = useMemo(() => {
    if (!visible) return [];
    const current = behaviorId ? behaviors.find(behavior => behavior.id === behaviorId) : undefined;
    return rankStackSuggestions(behaviors, current, excludeIds);
  }, [visible, behaviors, behaviorId, excludeIds]);

  const { behaviorCounts, allCount } = useMemo(
    () => computeBehaviorCounts(ranked.map(({ behavior }) => behavior)),
    [ranked],
  );
  // Only categories with something to pick get a chip.
  const shownCategories = useMemo(
    () => categories.filter(category => behaviorCounts[category.id]),
    [categories, behaviorCounts],
  );
  const activeCategory = shownCategories.find(category => category.id === categoryId);
  const activeCategoryId = activeCategory?.id ?? null;

  const rows = useMemo(() => {
    // Ticked behaviours (multi pick) stay on top in tap order, so the selection is always in view.
    const search = query.trim().toLowerCase();
    // A whole category is offered under its chip, or when its name is searched
    const wholeRows = (categoryIdPrefix == null ? [] : shownCategories)
      .map(category => ({ kind: 'category' as const, id: `${categoryIdPrefix}${category.id}`, category }))
      .filter(({ id }) => !excludeIds.includes(id));
    const pickedRows: PickerRow[] = picked.flatMap((id): PickerRow[] => {
      const whole = wholeRows.find(row => row.id === id);
      if (whole) return [whole];
      const found = ranked.find(({ behavior }) => behavior.id === id);
      return found ? [{ kind: 'behavior' as const, behavior: found.behavior }] : [];
    });
    const matches = filterStackSuggestions(ranked, query, activeCategoryId, picked);
    const showHeaders = matches.some(({ group }) => group !== 'other');
    const offeredRows = wholeRows.filter(
      ({ id, category }) =>
        !picked.includes(id) &&
        (search ? category.name.toLowerCase().includes(search) : category.id === activeCategoryId),
    );
    const result: PickerRow[] = [...pickedRows, ...offeredRows];
    matches.forEach(({ behavior, group }, index) => {
      if (showHeaders && (index === 0 || matches[index - 1].group !== group)) {
        result.push({ kind: 'header', group });
      }
      result.push({ kind: 'behavior', behavior });
    });
    return result;
  }, [ranked, query, activeCategoryId, picked, shownCategories, categoryIdPrefix, excludeIds]);

  const close = () => {
    setQuery('');
    setCategoryId(null);
    setPicked([]);
    onClose();
  };

  const handleRowPress = (id: string) => {
    if (multiple) {
      setPicked(current => (current.includes(id) ? current.filter(pickedId => pickedId !== id) : [...current, id]));
      return;
    }
    setQuery('');
    setCategoryId(null);
    onPick?.(id);
  };

  const trimmedQuery = query.trim();
  const canCreate =
    onCreate != null &&
    trimmedQuery.length > 0 &&
    !behaviors.some(behavior => behavior.name.trim().toLowerCase() === trimmedQuery.toLowerCase());

  const handleCreate = () => {
    const id = onCreate?.(capitalizeFirst(trimmedQuery));
    if (!id) return;
    setQuery('');
    if (multiple) setPicked(current => [...current, id]);
    else onPick?.(id);
  };

  const handleAdd = () => {
    const ids = picked;
    setQuery('');
    setCategoryId(null);
    setPicked([]);
    onPickMany?.(ids);
  };

  return (
    <AppModal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={close}
    >
      <View style={[styles.overlay, keyboardUp && styles.overlayTop]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
        />
        <View style={[styles.sheet, keyboardUp && styles.sheetKeyboardUp]}>
          <TextInput
            style={styles.search}
            placeholder="Search behaviours"
            placeholderTextColor={Colors.text.faint}
            value={query}
            onChangeText={setQuery}
          />
          {shownCategories.length > 0 && (
            <StackPickerCategoryRow
              categories={shownCategories}
              counts={behaviorCounts}
              allCount={allCount}
              selectedId={activeCategoryId}
              onSelect={setCategoryId}
            />
          )}
          <FlatList
            style={styles.list}
            data={rows}
            keyExtractor={row =>
              row.kind === 'header' ? `header:${row.group}` : row.kind === 'category' ? row.id : row.behavior.id
            }
            keyboardShouldPersistTaps="handled"
            renderItem={({ item: row }) => {
              if (row.kind === 'header') return <Text style={styles.groupLabel}>{GROUP_LABELS[row.group]}</Text>;
              const item = row.kind === 'category' ? { id: row.id, name: `All of ${row.category.name}` } : row.behavior;
              return (
                <Pressable
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                  onPress={() => handleRowPress(item.id)}
                  accessibilityRole={multiple ? 'checkbox' : 'button'}
                  accessibilityState={multiple ? { checked: picked.includes(item.id) } : undefined}
                >
                  {multiple && (
                    <View style={[styles.checkbox, picked.includes(item.id) && styles.checkboxOn]}>
                      {picked.includes(item.id) && (
                        <Ionicons
                          name="checkmark"
                          size={16}
                          color={Colors.bg.black}
                        />
                      )}
                    </View>
                  )}
                  {row.kind === 'category' ? (
                    <AppIcon
                      value={row.category.emoji}
                      fallback="📁"
                      size={22}
                    />
                  ) : (
                    <BehaviorIcon
                      behavior={row.behavior}
                      size={22}
                    />
                  )}
                  <Text
                    style={styles.name}
                    numberOfLines={1}
                  >
                    {item.name}
                  </Text>
                </Pressable>
              );
            }}
            ListHeaderComponent={
              canCreate ? (
                <Pressable
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                  onPress={handleCreate}
                  accessibilityRole="button"
                >
                  <View style={styles.createIcon}>
                    <Ionicons
                      name="add"
                      size={18}
                      color={Colors.bg.black}
                    />
                  </View>
                  <Text
                    style={styles.createText}
                    numberOfLines={1}
                  >
                    Create "{capitalizeFirst(trimmedQuery)}"
                  </Text>
                </Pressable>
              ) : null
            }
            ListEmptyComponent={
              <View>
                <Text style={styles.empty}>
                  {activeCategory ? `No behaviours found in ${activeCategory.name}` : 'No behaviours found'}
                </Text>
                {activeCategory ? (
                  <Pressable
                    onPress={() => setCategoryId(null)}
                    accessibilityRole="button"
                    hitSlop={8}
                  >
                    <Text style={styles.searchAll}>Search all categories</Text>
                  </Pressable>
                ) : null}
              </View>
            }
          />
          {multiple && (
            <Button
              variant="primary"
              disabled={picked.length === 0}
              onPress={handleAdd}
            >
              {picked.length > 0 ? `Add ${picked.length}` : 'Add'}
            </Button>
          )}
        </View>
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  overlayTop: { justifyContent: 'flex-start' },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  // A set height, so filtering never resizes the dialog.
  sheet: {
    height: '80%',
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  sheetKeyboardUp: { height: '55%' },
  list: { flex: 1 },
  search: {
    backgroundColor: Colors.bg.input,
    color: Colors.text.primary,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  pressed: {
    opacity: 0.6,
  },
  groupLabel: {
    color: Colors.text.muted,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingTop: 10,
    paddingBottom: 2,
    paddingHorizontal: 4,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.border.light,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: {
    backgroundColor: Colors.type.desirable,
    borderColor: Colors.type.desirable,
  },
  createIcon: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: Colors.type.desirable,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createText: {
    flex: 1,
    color: Colors.type.desirable,
    fontSize: 15,
    fontWeight: '600',
  },
  name: {
    flex: 1,
    color: Colors.text.primary,
    fontSize: 15,
  },
  empty: {
    color: Colors.text.muted,
    textAlign: 'center',
    paddingVertical: 24,
  },
  searchAll: {
    color: Colors.type.desirable,
    fontWeight: '600',
    textAlign: 'center',
    paddingBottom: 16,
  },
});
