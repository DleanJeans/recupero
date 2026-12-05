import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { type MealFormLayout, useMealFormUiStore } from '../../../store/meal-form-ui-store';
import { Colors } from '../../../utils/colors';

const OPTIONS: { value: MealFormLayout; label: string }[] = [
  { value: 'tabs', label: 'Tabs' },
  { value: 'fold', label: 'Fold' },
];

/** Header switch between the two Cook a meal layouts. */
export function MealLayoutToggle() {
  const layout = useMealFormUiStore(state => state.layout);
  return (
    <View style={styles.seg}>
      {OPTIONS.map(option => {
        const on = option.value === layout;
        return (
          <Pressable
            key={option.value}
            style={[styles.item, on && styles.itemOn]}
            onPress={() => useMealFormUiStore.getState().setLayout(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${option.label} layout`}
          >
            <Text style={[styles.text, on && styles.textOn]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  seg: { flexDirection: 'row', backgroundColor: Colors.bg.input, borderRadius: 8, padding: 2, marginRight: 8 },
  item: { paddingHorizontal: 10, minHeight: 30, justifyContent: 'center', borderRadius: 6 },
  itemOn: { backgroundColor: Colors.text.primary },
  text: { color: Colors.text.muted, fontSize: 12, fontWeight: '700' },
  textOn: { color: Colors.bg.black },
});
