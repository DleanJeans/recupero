import React, { useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { CategoryPill } from '../../../components/category-pill';
import { useMouseDragScroll } from '../../../hooks/use-mouse-drag-scroll';
import { useSettingsStore } from '../../../store/settings-store';
import type { Category } from '../../../types/behavior';
import { CATEGORY_CHIP_GAP } from '../../../utils/category-row-utils';

interface StackPickerCategoryRowProps {
  categories: Category[];
  counts: Record<string, number>;
  allCount: number;
  selectedId: string | null;
  onSelect: (categoryId: string | null) => void;
}

/** One sideways-scrolling row of category chips; tapping the picked chip again goes back to All. */
export function StackPickerCategoryRow({
  categories,
  counts,
  allCount,
  selectedId,
  onSelect,
}: StackPickerCategoryRowProps) {
  const hideNames = useSettingsStore(state => state.hideCategoryNames);
  const frameRef = useRef<View>(null);
  const scrollRef = useRef<ScrollView>(null);
  useMouseDragScroll(frameRef, scrollRef);

  return (
    <View
      ref={frameRef}
      style={styles.frame}
    >
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.row}
      >
        <CategoryPill
          label="All"
          count={allCount}
          active={selectedId === null}
          iconOnly={hideNames}
          onPress={() => onSelect(null)}
        />
        {categories.map(category => (
          <CategoryPill
            key={category.id}
            icon={category.emoji}
            label={category.name}
            count={counts[category.id] ?? 0}
            active={selectedId === category.id}
            iconOnly={hideNames}
            onPress={() => onSelect(selectedId === category.id ? null : category.id)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flexGrow: 0, flexShrink: 0 },
  row: { gap: CATEGORY_CHIP_GAP },
});
