import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useBehaviorActionSheetStore } from '../../../store/behavior-action-sheet-store';
import type { BehaviorEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { MealBatchSummary } from './meal-batch-summary';
import { MealPortionChips } from './meal-portion-chips';

/** Open pots of a dish, shown inside the dish's own card under its row. Long-press one for the batch's menu. */
export function NestedMealBatches({ batches }: { batches: BehaviorEntry[] }) {
  const openActionSheet = useBehaviorActionSheetStore(state => state.open);
  return (
    <>
      {batches.map(batch => (
        <View key={batch.id}>
          <View style={styles.separator} />
          <Pressable
            style={styles.summary}
            onLongPress={() => openActionSheet(batch.id)}
            accessibilityLabel={`${batch.name} batch`}
            accessibilityHint="Long-press for the batch's menu."
          >
            <MealBatchSummary
              behavior={batch}
              nested
            />
          </Pressable>
          <MealPortionChips behavior={batch} />
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  separator: { height: 1, backgroundColor: Colors.border.default, marginLeft: 20, marginRight: 14, marginBottom: 10 },
  summary: { paddingLeft: 20, paddingRight: 14, paddingBottom: 10 },
});
