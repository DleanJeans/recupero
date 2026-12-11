import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppModal } from '../../../components/app-modal';
import { Text } from '../../../components/text';
import { useBehaviorStore } from '../../../store/behavior-store';
import type { BehaviorEntry, LogEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import {
  getBehaviorAmountField,
  getBehaviorMetadataFields,
  getMetadataFieldCalculation,
} from '../../../utils/metadata-calculation-utils';

const MAX_LOGS = 40;

interface IngredientLogPickerModalProps {
  behavior?: BehaviorEntry;
  /** The log currently linked to the ingredient row. */
  selectedLogId?: string;
  /** Called with the picked log and its amount, or with no log to unlink. */
  onSelect: (log?: LogEntry, amount?: number) => void;
  onClose: () => void;
}

/** Lists an ingredient's earlier logs (e.g. when it was bought) so one can be used as the ingredient. */
export function IngredientLogPickerModal({
  behavior,
  selectedLogId,
  onSelect,
  onClose,
}: IngredientLogPickerModalProps) {
  const insets = useSafeAreaInsets();
  const categories = useBehaviorStore(state => state.categories);
  const fields = useMemo(
    () => (behavior ? getBehaviorMetadataFields(behavior, categories) : []),
    [behavior, categories],
  );
  const amountField = behavior ? getBehaviorAmountField(behavior, fields) : undefined;
  const logs = useMemo(
    () =>
      (behavior?.logs ?? [])
        .filter(log => !log.batchBehaviorId)
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, MAX_LOGS),
    [behavior],
  );

  const describe = (log: LogEntry): string => {
    const parts = [new Date(log.timestamp).toLocaleDateString()];
    for (const field of fields) {
      const value = log.metadata?.[field.key];
      if (typeof value !== 'number') continue;
      if (field.key !== amountField?.key && getMetadataFieldCalculation(field) !== 'manual') continue;
      parts.push(`${field.label} ${value}${field.unit ? ` ${field.unit}` : ''}`);
    }
    if (log.usedInBatchId && log.id !== selectedLogId) parts.push('already in a meal');
    return parts.join(' · ');
  };

  return (
    <AppModal
      visible={behavior != null}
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
          <Text
            style={styles.title}
            numberOfLines={1}
          >
            {`Use a logged ${behavior?.name ?? ''}`}
          </Text>
          <ScrollView>
            {selectedLogId != null && (
              <Pressable
                style={styles.row}
                onPress={() => onSelect(undefined)}
                accessibilityRole="button"
              >
                <Text style={styles.unlink}>Don't link a log</Text>
              </Pressable>
            )}
            {logs.length === 0 && <Text style={styles.empty}>No logs yet.</Text>}
            {logs.map(log => {
              const amount = amountField ? log.metadata?.[amountField.key] : undefined;
              return (
                <Pressable
                  key={log.id}
                  style={[styles.row, log.id === selectedLogId && styles.selected]}
                  onPress={() => onSelect(log, typeof amount === 'number' ? amount : undefined)}
                  accessibilityRole="button"
                >
                  <Text
                    style={styles.sub}
                    numberOfLines={1}
                  >
                    {describe(log)}
                  </Text>
                </Pressable>
              );
            })}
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
  row: { paddingHorizontal: 16, paddingVertical: 12 },
  selected: { backgroundColor: Colors.bg.input },
  sub: { color: Colors.text.primary, fontSize: 14 },
  unlink: { color: Colors.text.muted, fontSize: 14 },
});
