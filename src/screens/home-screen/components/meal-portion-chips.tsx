import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useBehaviorStore } from '../../../store/behavior-store';
import type { BehaviorEntry } from '../../../types/behavior';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { getBatchStatus } from '../../../utils/meal-batch-utils';

/** Under a meal batch's card: one chip per weighed portion (tap to log it), or one "Log a portion" chip. */
export function MealPortionChips({ behavior }: { behavior: BehaviorEntry }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const categories = useBehaviorStore(state => state.categories);
  const unit = getBatchStatus(behavior, categories)?.unit ?? '';
  const portions = behavior.batch?.portions ?? [];
  if (portions.length === 0) {
    return (
      <View style={styles.row}>
        <Pressable
          style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
          onPress={() => navigation.navigate('BehaviorLog', { behaviorId: behavior.id, initialMode: 'log' })}
          accessibilityRole="button"
          accessibilityLabel={`Log a portion of ${behavior.name}`}
        >
          <Text style={styles.amount}>Log a portion</Text>
          <Text style={styles.hint}>no weighed portions</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <View style={styles.row}>
      {portions.map((portion, index) => {
        const eaten = portion.done === true || behavior.logs.some(log => log.batchPortionId === portion.id);
        const label = `${portion.amount}${unit ? ` ${unit}` : ''}`;
        return (
          <Pressable
            key={portion.id}
            style={({ pressed }) => [styles.chip, eaten && styles.eaten, pressed && !eaten && styles.pressed]}
            disabled={eaten}
            onPress={() =>
              navigation.navigate('BehaviorLog', {
                behaviorId: behavior.id,
                initialMode: 'log',
                batchPortion: { portionId: portion.id, amount: portion.amount },
              })
            }
            accessibilityRole="button"
            accessibilityState={{ disabled: eaten }}
            accessibilityLabel={eaten ? `Portion ${index + 1}, ${label}, eaten` : `Log portion ${index + 1}, ${label}`}
          >
            <Text
              style={[styles.amount, eaten && styles.eatenText]}
              numberOfLines={1}
            >
              {label}
            </Text>
            <Text style={[styles.hint, eaten && styles.eatenText]}>{eaten ? 'eaten' : 'log'}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingLeft: 20, paddingRight: 14, paddingBottom: 12 },
  chip: {
    flexGrow: 1,
    flexBasis: '22%',
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border.light,
  },
  eaten: { backgroundColor: '#1f3d2b', borderColor: '#2f6b45' },
  pressed: { opacity: 0.7 },
  amount: { color: Colors.text.primary, fontSize: 13, fontWeight: '700' },
  hint: { color: Colors.text.muted, fontSize: 10 },
  eatenText: { color: '#4ade80', textDecorationLine: 'line-through' },
});
