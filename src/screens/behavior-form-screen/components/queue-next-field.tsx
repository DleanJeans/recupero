import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Button } from '../../../components/button';
import { CheckboxRow } from '../../../components/checkbox-row';
import { Text } from '../../../components/text';
import { useBehaviorStore } from '../../../store/behavior-store';
import type { QueueNext } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { formatQueueDelay, nextQueueDelay } from '../../../utils/up-next-utils';
import { StackBehaviorPickerModal } from '../../behavior-screen/components/stack-behavior-picker-modal';

interface Props {
  /** Undefined while adding a new behaviour. */
  behaviorId: string | undefined;
  enabled: boolean;
  value: QueueNext;
  onToggle: () => void;
  onChange: (value: QueueNext) => void;
}

/** Behavior form: the behaviours that wait in Up next once this one is logged, each right away or after a while. */
export function QueueNextField({ behaviorId, enabled, value, onToggle, onChange }: Props) {
  const behaviors = useBehaviorStore(s => s.behaviors);
  const [pickerOpen, setPickerOpen] = useState(false);
  const { items, skipIfDone } = value;
  const excludeIds = useMemo(
    () => [...(behaviorId ? [behaviorId] : []), ...items.map(item => item.behaviorId)],
    [behaviorId, items],
  );
  const rows = items.flatMap(item => {
    const behavior = behaviors.find(candidate => candidate.id === item.behaviorId);
    return behavior ? [{ item, behavior }] : [];
  });

  return (
    <CheckboxRow
      label="Queue next"
      hint="Line up other behaviors after logging this"
      checked={enabled}
      onToggle={onToggle}
    >
      {enabled && (
        <View style={styles.content}>
          {rows.map(({ item, behavior }) => {
            const delay = formatQueueDelay(item.delayMin);
            return (
              <View
                key={item.behaviorId}
                style={styles.row}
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
                <Pressable
                  style={({ pressed }) => [styles.delay, pressed && styles.pressed]}
                  onPress={() =>
                    onChange({
                      ...value,
                      items: items.map(other =>
                        other === item ? { ...item, delayMin: nextQueueDelay(item.delayMin) } : other,
                      ),
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Wait for ${behavior.name}: ${delay}`}
                  accessibilityHint="Changes the wait"
                >
                  <Ionicons
                    name="time-outline"
                    size={14}
                    color={Colors.text.primary}
                  />
                  <Text
                    style={styles.delayText}
                    numberOfLines={1}
                  >
                    {delay}
                  </Text>
                </Pressable>
                <Button
                  variant="icon"
                  style={styles.remove}
                  onPress={() => onChange({ ...value, items: items.filter(other => other !== item) })}
                  accessibilityLabel={`Remove ${behavior.name}`}
                >
                  <Ionicons
                    name="close"
                    size={18}
                    color={Colors.text.light}
                  />
                </Button>
              </View>
            );
          })}
          <Pressable
            style={({ pressed }) => [styles.add, pressed && styles.pressed]}
            onPress={() => setPickerOpen(true)}
            accessibilityRole="button"
          >
            <Ionicons
              name="add"
              size={16}
              color={Colors.text.secondary}
            />
            <Text style={styles.addText}>Add behavior</Text>
          </Pressable>
          <CheckboxRow
            variant="row"
            label="Skip if done today"
            hint="Leaves out anything you already logged"
            checked={skipIfDone}
            onToggle={() => onChange({ ...value, skipIfDone: !skipIfDone })}
          />
          <StackBehaviorPickerModal
            visible={pickerOpen}
            behaviorId={behaviorId}
            excludeIds={excludeIds}
            onClose={() => setPickerOpen(false)}
            onPickMany={ids => {
              onChange({ ...value, items: [...items, ...ids.map(id => ({ behaviorId: id, delayMin: 0 }))] });
              setPickerOpen(false);
            }}
          />
        </View>
      )}
    </CheckboxRow>
  );
}

const styles = StyleSheet.create({
  content: { gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingLeft: 12,
    borderRadius: 10,
    backgroundColor: Colors.bg.card,
  },
  name: { flex: 1, color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  delay: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
    minHeight: 40,
    paddingHorizontal: 11,
    borderRadius: 9,
    backgroundColor: Colors.bg.elevated,
  },
  delayText: { color: Colors.text.primary, fontSize: 13, fontWeight: '600', flexShrink: 0 },
  remove: { justifyContent: 'center', marginLeft: -8 },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.border.light,
  },
  addText: { color: Colors.text.secondary, fontSize: 14, fontWeight: '600' },
  pressed: { opacity: 0.7 },
});
