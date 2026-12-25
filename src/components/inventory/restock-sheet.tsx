import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useBehaviorStore } from '../../store/behavior-store';
import { useUndoToastStore } from '../../store/undo-toast-store';
import type { InventoryStock } from '../../types/inventory';
import { Colors } from '../../utils/colors';
import { finishBuyTasks, restockItem } from '../../utils/inventory-actions';
import { formatAmount, formatDays, hasOpenBuyTask } from '../../utils/inventory-utils';
import { Button } from '../button';
import { CueSegmentedControl } from '../cues/cue-segmented-control';
import { SheetDialog } from '../sheet-dialog';
import { Stepper } from '../stepper';
import { Text } from '../text';

const MODES = [
  { value: 'add', label: "Add to what's left" },
  { value: 'replace', label: 'Old one is gone' },
] as const;
type Mode = (typeof MODES)[number]['value'];

interface RestockSheetProps {
  stock: InventoryStock;
  onClose: () => void;
}

/** Refills an item after buying it, and finishes its Buy task. */
export function RestockSheet({ stock, onClose }: RestockSheetProps) {
  const { item, left, days } = stock;
  const showUndo = useUndoToastStore(state => state.show);
  const hasTask = useBehaviorStore(state => hasOpenBuyTask(state.tasks, item.id));
  const [mode, setMode] = useState<Mode>('add');
  const [packs, setPacks] = useState(1);
  const bought = packs * item.full;
  const total = mode === 'replace' ? bought : left + bought;
  // Days last as long per unit as now; with nothing left there is no ratio, so use the pace itself
  const lasts =
    stock.logsPerDay && item.perLog > 0 && (days != null || left <= 0)
      ? formatDays(total / (item.perLog * stock.logsPerDay)).toLowerCase()
      : undefined;

  const restock = () => {
    const onUndo = restockItem(item.id, bought, mode === 'replace');
    showUndo({
      title: `${item.name} restocked`,
      body: lasts ? `Lasts about ${lasts}` : `${formatAmount(total)} ${item.unit} left`,
      onUndo,
    });
    onClose();
  };

  return (
    <SheetDialog
      title={`Restock ${item.name}`}
      onClose={onClose}
    >
      <CueSegmentedControl
        value={mode}
        options={MODES}
        onChange={setMode}
      />
      <View style={styles.box}>
        <View style={[styles.row, styles.divider]}>
          <Text style={styles.label}>Bought</Text>
          <Stepper
            label="bought"
            value={`${packs} × ${formatAmount(item.full)}`}
            onStep={direction => setPacks(count => Math.max(1, count + direction))}
            atMin={packs <= 1}
          />
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>You'll have</Text>
          <Text
            style={styles.value}
            numberOfLines={1}
          >
            {`${formatAmount(total)} ${item.unit}${lasts ? `, ${lasts}` : ''}`}
          </Text>
        </View>
      </View>
      <Button
        variant="primary"
        onPress={restock}
      >
        Restock
      </Button>
      {hasTask && (
        <>
          <Text style={styles.note}>Also finishes the Buy task</Text>
          <Button
            variant="ghost"
            onPress={() => {
              finishBuyTasks(item.id);
              onClose();
            }}
          >
            Just tick the task
          </Button>
        </>
      )}
    </SheetDialog>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: Colors.bg.input, borderRadius: 14, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56 },
  divider: { borderBottomWidth: 1, borderBottomColor: Colors.border.dim },
  label: { flex: 1, color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
  value: { flexShrink: 0, color: Colors.text.primary, fontSize: 14, fontWeight: '700' },
  note: { color: Colors.text.muted, fontSize: 13, textAlign: 'center' },
});
