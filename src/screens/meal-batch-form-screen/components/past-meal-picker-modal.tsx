import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppModal } from '../../../components/app-modal';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Text } from '../../../components/text';
import { useBehaviorStore } from '../../../store/behavior-store';
import type { BehaviorEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { stripBatchNameDate } from '../../../utils/meal-batch-utils';

interface PastMealPickerModalProps {
  visible: boolean;
  onSelect: (meal: BehaviorEntry) => void;
  onClose: () => void;
}

/** Lists meals cooked before (finished ones too), newest first, to copy one as the recipe for a new meal. */
export function PastMealPickerModal({ visible, onSelect, onClose }: PastMealPickerModalProps) {
  const insets = useSafeAreaInsets();
  const behaviors = useBehaviorStore(state => state.behaviors);
  const meals = useMemo(
    () => behaviors.filter(behavior => behavior.batch).sort((a, b) => b.batch!.cookedAt - a.batch!.cookedAt),
    [behaviors],
  );
  return (
    <AppModal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel="Close"
      >
        <Pressable style={[styles.sheet, { paddingBottom: 12 + insets.bottom }]}>
          <Text style={styles.title}>Past meals</Text>
          <ScrollView>
            {meals.length === 0 && <Text style={styles.empty}>No meals cooked yet.</Text>}
            {meals.map(meal => (
              <Pressable
                key={meal.id}
                style={styles.row}
                onPress={() => onSelect(meal)}
                accessibilityRole="button"
                accessibilityLabel={`Use ${meal.name}`}
              >
                <BehaviorIcon
                  behavior={meal}
                  size={28}
                />
                <View style={styles.text}>
                  <Text
                    style={styles.name}
                    numberOfLines={1}
                  >
                    {stripBatchNameDate(meal.name)}
                  </Text>
                  <Text
                    style={styles.sub}
                    numberOfLines={1}
                  >
                    {`${new Date(meal.batch!.cookedAt).toLocaleDateString()} · ${meal.batch!.ingredients.length} ingredients${meal.batch!.recipe?.length || meal.batch!.steps ? ' · steps' : ''}`}
                  </Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </Pressable>
      </Pressable>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '70%',
    backgroundColor: Colors.bg.card,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingTop: 14,
  },
  title: { color: Colors.text.primary, fontSize: 16, fontWeight: '700', paddingHorizontal: 16, paddingBottom: 8 },
  empty: { color: Colors.text.faint, fontSize: 13, paddingHorizontal: 16, paddingVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  text: { flex: 1, minWidth: 0 },
  name: { color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  sub: { color: Colors.text.muted, fontSize: 12, marginTop: 1 },
});
