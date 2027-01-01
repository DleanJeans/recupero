import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useIsLandscape } from '../../../hooks/use-wide-layout';
import { type MealFormSection, useMealFormUiStore } from '../../../store/meal-form-ui-store';
import { Colors } from '../../../utils/colors';
import { segmentStyles } from '../../../utils/segment-styles';

type TabKey = Exclude<MealFormSection, 'macros'>;
const TABS: { key: TabKey; title: string }[] = [
  { key: 'ingredients', title: 'Ingredients' },
  { key: 'recipe', title: 'Recipe' },
  { key: 'portions', title: 'Portions' },
];

/** Tab bar of the "Tabs" layout: Ingredients (with Macros), Recipe and Portions. Sticks to the top while scrolling. */
export function MealFormTabs({ counts }: { counts: Record<TabKey, string> }) {
  const tab = useMealFormUiStore(state => state.tab);
  const landscape = useIsLandscape();
  return (
    <View style={styles.wrap}>
      <View style={[styles.bar, landscape && segmentStyles.fitRow]}>
        {TABS.map(({ key, title }) => {
          const on = tab === key || (key === 'ingredients' && tab === 'macros');
          return (
            <Pressable
              key={key}
              style={[styles.item, landscape ? segmentStyles.fitItem : segmentStyles.fill, on && styles.itemOn]}
              onPress={() => useMealFormUiStore.getState().setTab(key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
            >
              <Text
                style={[styles.text, on && styles.textOn]}
                numberOfLines={1}
              >
                {title}
                <Text style={[styles.count, on && styles.countOn]}>{`  ${counts[key]}`}</Text>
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
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 38,
    borderRadius: 8,
    paddingHorizontal: 4,
  },
  itemOn: { backgroundColor: Colors.bg.input },
  text: { color: Colors.text.muted, fontSize: 13, fontWeight: '600' },
  textOn: { color: Colors.text.primary },
  count: { color: Colors.text.faint, fontSize: 11, fontWeight: '400' },
  countOn: { color: Colors.text.muted },
});
