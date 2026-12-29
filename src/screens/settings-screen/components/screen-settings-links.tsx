import { Ionicons } from '@expo/vector-icons';
import { type NavigationProp, useNavigation } from '@react-navigation/native';
import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useBehaviorStore } from '../../../store/behavior-store';
import { type ScreenSettingsId, useScreenSettingsStore } from '../../../store/screen-settings-store';
import { useScreenUiStore } from '../../../store/screen-ui-store';
import { useSettingsStore } from '../../../store/settings-store';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { getCookSettingsCategory } from '../../../utils/cook-batch-utils';
import { hasFloatingTimerSetting } from '../../../utils/launch-app';

interface LinkRow {
  icon: 'cart-outline' | 'timer-outline' | 'notifications-outline' | 'book-outline' | 'pricetag-outline';
  label: string;
  hint: string;
  onPress: () => void;
}

/** Rows that open the settings kept on the screen they're for: each opens that screen with its settings showing. */
export function ScreenSettingsLinks() {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const hidePrivate = useSettingsStore(s => s.hidePrivate);
  const cookCategoryIds = useSettingsStore(s => s.cookBatchCategoryIds);
  const cookCategory = useBehaviorStore(s => getCookSettingsCategory(s.categories, cookCategoryIds));

  const openOn = (screen: 'Tasks' | 'Timer' | 'Reminders' | 'Journal', id: ScreenSettingsId) => () => {
    if (id === 'shopping') useScreenUiStore.getState().setTaskScreenTab('shopping');
    navigation.navigate(screen);
    useScreenSettingsStore.getState().open(id);
  };

  const rows: LinkRow[] = [
    {
      icon: 'cart-outline',
      label: 'Shopping',
      // iPhone can't open another app for the timer
      hint: Platform.OS === 'ios' ? 'Add to buy defaults' : 'Timer app, Add to buy defaults',
      onPress: openOn('Tasks', 'shopping'),
    },
  ];
  if (hasFloatingTimerSetting()) {
    rows.push({ icon: 'timer-outline', label: 'Timer', hint: 'Floating timer', onPress: openOn('Timer', 'timer') });
  }
  rows.push({
    icon: 'notifications-outline',
    label: 'Reminders',
    hint: 'Reminder toast',
    onPress: openOn('Reminders', 'reminders'),
  });
  if (!hidePrivate) {
    rows.push({
      icon: 'book-outline',
      label: 'Journal',
      hint: 'Words a day, export pages',
      onPress: openOn('Journal', 'journal'),
    });
  }
  if (cookCategory) {
    rows.push({
      icon: 'pricetag-outline',
      label: `${cookCategory.name} category`,
      hint: 'Cook a meal button',
      onPress: () => navigation.navigate('CategoryForm', { categoryId: cookCategory.id }),
    });
  }

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>ON THEIR OWN SCREENS</Text>
      <View style={styles.card}>
        {rows.map((row, index) => (
          <Pressable
            key={row.label}
            style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && styles.pressed]}
            onPress={row.onPress}
            accessibilityRole="button"
          >
            <Ionicons
              name={row.icon}
              size={20}
              color={Colors.text.secondary}
            />
            <View style={styles.labels}>
              <Text
                style={styles.label}
                numberOfLines={1}
              >
                {row.label}
              </Text>
              <Text
                style={styles.hint}
                numberOfLines={1}
              >
                {row.hint}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={Colors.text.faint}
            />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 24, marginHorizontal: 16 },
  sectionTitle: {
    color: Colors.text.faint,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: { backgroundColor: Colors.bg.card, borderRadius: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 11 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border.default },
  pressed: { opacity: 0.7 },
  labels: { flex: 1, minWidth: 0, gap: 2 },
  label: { color: Colors.text.secondary, fontSize: 15 },
  hint: { color: Colors.text.faint, fontSize: 12 },
});
