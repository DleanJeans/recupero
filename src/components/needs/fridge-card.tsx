import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useFridge } from '../../hooks/use-fridge';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { getFoodDays, isUseSoon } from '../../utils/fridge-utils';
import { Text } from '../text';

/** Opens the Fridge from the Hunger screen, with how long the food at home lasts. Hidden without any weighed food. */
export function FridgeCard({ now }: { now: number }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { items, foods, coverage } = useFridge();
  if (foods.length === 0 && items.length === 0) return null;
  const days = getFoodDays(coverage);
  const soon = items.filter(item => isUseSoon(item, now)).length;
  const title =
    items.length === 0
      ? 'Fridge'
      : days != null
        ? `${days.toFixed(1)} days of food at home`
        : `${items.length} ${items.length === 1 ? 'food' : 'foods'} at home`;
  const detail =
    items.length === 0
      ? 'Add what you have to see how long it lasts'
      : soon > 0
        ? `${soon} ${soon === 1 ? 'food' : 'foods'} to use by tomorrow`
        : 'Nothing to use up yet';
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={() => navigation.navigate('Fridge')}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}. Open the fridge`}
    >
      <View style={styles.fridge}>
        <View style={[styles.handle, styles.handleTop]} />
        <View style={styles.gap} />
        <View style={[styles.handle, styles.handleBottom]} />
      </View>
      <View style={styles.text}>
        <Text
          style={styles.title}
          numberOfLines={1}
        >
          {title}
        </Text>
        <Text
          style={[styles.detail, soon > 0 && styles.soon]}
          numberOfLines={1}
        >
          {detail}
        </Text>
      </View>
      <Ionicons
        name="chevron-forward"
        size={20}
        color={Colors.text.muted}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: Colors.bg.input,
  },
  pressed: { opacity: 0.7 },
  fridge: { width: 38, height: 50, borderRadius: 8, backgroundColor: '#5b656b', overflow: 'hidden' },
  gap: { position: 'absolute', left: 0, right: 0, top: 17, height: 2, backgroundColor: '#22272a' },
  handle: { position: 'absolute', right: 5, width: 3, borderRadius: 2, backgroundColor: '#d5dde1' },
  handleTop: { top: 6, height: 7 },
  handleBottom: { top: 23, height: 13 },
  text: { flex: 1, minWidth: 0 },
  title: { color: Colors.text.primary, fontSize: 15, fontWeight: '700' },
  detail: { color: Colors.text.muted, fontSize: 13, marginTop: 2 },
  soon: { color: Colors.type.neutral },
});
