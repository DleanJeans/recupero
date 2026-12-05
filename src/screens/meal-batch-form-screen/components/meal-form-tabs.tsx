import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { type MealFormSection, useMealFormUiStore } from '../../../store/meal-form-ui-store';
import { Colors } from '../../../utils/colors';

type TabKey = Exclude<MealFormSection, 'macros'>;
const TABS: TabKey[] = ['ingredients', 'recipe', 'portions'];

/** Tab bar of the "Tabs" layout: Ingredients (with Macros), Recipe and Portions. Sticks to the top while scrolling. */
export function MealFormTabs({ labels }: { labels: Record<TabKey, string> }) {
  const tab = useMealFormUiStore(state => state.tab);
  return (
    <View style={styles.wrap}>
      <View style={styles.bar}>
        {TABS.map(key => {
          const on = tab === key || (key === 'ingredients' && tab === 'macros');
          return (
            <Pressable
              key={key}
              style={[styles.item, on && styles.itemOn]}
              onPress={() => useMealFormUiStore.getState().setTab(key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
            >
              <Text
                style={[styles.text, on && styles.textOn]}
                numberOfLines={1}
              >
                {labels[key]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: Colors.bg.primary, paddingVertical: 4 },
  bar: { flexDirection: 'row', backgroundColor: Colors.bg.card, borderRadius: 10, padding: 3 },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 38,
    borderRadius: 8,
    paddingHorizontal: 4,
  },
  itemOn: { backgroundColor: Colors.bg.input },
  text: { color: Colors.text.muted, fontSize: 13, fontWeight: '600' },
  textOn: { color: Colors.text.primary },
});
