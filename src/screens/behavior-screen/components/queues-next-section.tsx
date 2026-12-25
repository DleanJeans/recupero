import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import { formatQueueDelay } from '../../../utils/up-next-utils';
import type { BehaviorLogFormModel } from './use-behavior-log-form';

/** New log: what it will line up in Up next. Tap one to leave it out this time. */
export function QueuesNextSection({ form }: { form: BehaviorLogFormModel }) {
  const { queueLeftOutIds, queueTargets, toggleQueueTarget } = form;
  if (queueTargets.length === 0) return null;
  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={styles.label}>Queues next</Text>
        <Text style={styles.hint}>Tap to leave out</Text>
      </View>
      {queueTargets.map(({ behavior, delayMin }) => {
        const checked = !queueLeftOutIds.includes(behavior.id);
        return (
          <Pressable
            key={behavior.id}
            style={({ pressed }) => [styles.row, !checked && styles.leftOut, pressed && styles.pressed]}
            onPress={() => toggleQueueTarget(behavior.id)}
            accessibilityRole="checkbox"
            accessibilityLabel={`Queue ${behavior.name}, ${formatQueueDelay(delayMin)}`}
            accessibilityState={{ checked }}
          >
            <BehaviorIcon
              behavior={behavior}
              size={20}
            />
            <Text
              style={styles.name}
              numberOfLines={1}
            >
              {behavior.name}
            </Text>
            <Text
              style={styles.delay}
              numberOfLines={1}
            >
              {formatQueueDelay(delayMin)}
            </Text>
            <Ionicons
              name={checked ? 'checkbox' : 'square-outline'}
              size={22}
              color={checked ? Colors.text.primary : Colors.border.light}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8, marginBottom: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: {
    color: Colors.text.light,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  hint: { color: Colors.text.muted, fontSize: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: Colors.bg.card,
  },
  leftOut: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
  name: { flex: 1, color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  delay: { color: Colors.text.muted, fontSize: 13, flexShrink: 0 },
});
