import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Text } from '../../../components/text';
import { ToastCountdownRing } from '../../../components/toast-countdown-ring';
import { useBehaviorStore } from '../../../store/behavior-store';
import type { BehaviorEntry } from '../../../types/behavior';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { confirmFinishBatch } from '../../../utils/finish-batch';
import { buildBatchName, getBatchStatus, stripBatchNameDate } from '../../../utils/meal-batch-utils';
import { BatchLeftoverModal } from './batch-leftover-modal';

/** Top of a meal batch's card: a ring of how much of the pot is left, the name, and Weigh / Edit / Finish.
 *  `nested`: shown inside its dish's card, so the dish's name and picture are already above it. The ring shows the
 *  share left and the text names the batch by its cooking date. */
export function MealBatchSummary({ behavior, nested = false }: { behavior: BehaviorEntry; nested?: boolean }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const categories = useBehaviorStore(state => state.categories);
  const [weighing, setWeighing] = useState(false);
  const status = getBatchStatus(behavior, categories);
  const cookedAt = behavior.batch?.cookedAt;
  const unit = status?.unit ? ` ${status.unit}` : '';
  const share = status && status.cooked > 0 ? Math.min(1, status.left / status.cooked) : 0;
  const date = cookedAt != null ? buildBatchName('', cookedAt).trim() : '';
  const percent = `${Math.round(share * 100)}%`;
  return (
    <View style={styles.wrap}>
      {!nested && (
        <Text
          style={styles.name}
          numberOfLines={2}
        >
          {stripBatchNameDate(behavior.name)}
          {date ? <Text style={styles.date}>{` ${date}`}</Text> : null}
        </Text>
      )}
      <View style={styles.row}>
        <ToastCountdownRing
          share={share}
          size={52}
        >
          {nested ? (
            <Text style={styles.percent}>{percent}</Text>
          ) : (
            <BehaviorIcon
              behavior={behavior}
              size={24}
            />
          )}
        </ToastCountdownRing>
        <View style={styles.text}>
          {status && nested && (
            <>
              <Text
                style={styles.batchDate}
                numberOfLines={1}
              >
                {date ? `${date.replace(/^· /, '')} batch` : 'Batch'}
              </Text>
              <Text
                style={styles.sub}
                numberOfLines={1}
              >
                <Text style={styles.left}>{status.left}</Text>
                {` / ${status.cooked}${unit} left`}
              </Text>
            </>
          )}
          {status && !nested && (
            <>
              <Text
                style={[styles.sub, styles.left]}
                numberOfLines={1}
              >{`${percent} left`}</Text>
              <Text
                style={styles.sub}
                numberOfLines={1}
              >{`${status.left} / ${status.cooked}${unit}`}</Text>
            </>
          )}
        </View>
        <Pressable
          style={({ pressed }) => [styles.icon, pressed && styles.pressed]}
          onPress={() => setWeighing(true)}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel={`Weigh leftover of ${behavior.name}`}
        >
          <MaterialCommunityIcons
            name="scale"
            size={18}
            color={Colors.text.light}
          />
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.icon, pressed && styles.pressed]}
          onPress={() => navigation.navigate('MealBatchForm', { behaviorId: behavior.id })}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel={`Edit batch ${behavior.name}`}
        >
          <Ionicons
            name="pencil"
            size={16}
            color={Colors.text.light}
          />
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.icon, pressed && styles.pressed]}
          onPress={() => confirmFinishBatch(behavior)}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel={`Finish batch ${behavior.name}`}
        >
          <Ionicons
            name="flag-outline"
            size={17}
            color={Colors.text.light}
          />
        </Pressable>
      </View>
      {weighing && (
        <BatchLeftoverModal
          behavior={behavior}
          onClose={() => setWeighing(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  text: { flex: 1, minWidth: 0, marginLeft: 4 },
  name: { color: Colors.text.primary, fontSize: 17, fontWeight: '700', lineHeight: 22 },
  date: { color: Colors.text.faint, fontWeight: '500' },
  sub: { color: Colors.text.muted, fontSize: 12 },
  left: { color: '#4ade80', fontWeight: '600' },
  percent: { color: '#4ade80', fontSize: 12, fontWeight: '700' },
  batchDate: { color: Colors.text.light, fontSize: 13, fontWeight: '600' },
  icon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  pressed: { opacity: 0.7 },
});
