import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useBehaviorStore } from '../../store/behavior-store';
import { useSettingsStore } from '../../store/settings-store';
import type { InventoryHistoryEntry, InventoryStock } from '../../types/inventory';
import { Colors } from '../../utils/colors';
import { describeDay, toDateString } from '../../utils/date-utils';
import { formatAmount } from '../../utils/inventory-utils';
import { formatTime } from '../../utils/time-utils';
import { Button } from '../button';
import { Text } from '../text';

const FIRST_ROWS = 6;

/** Every restock, count and log that changed an item, newest first. */
export function StockHistory({ stock }: { stock: InventoryStock }) {
  const behaviors = useBehaviorStore(state => state.behaviors);
  const hidePrivate = useSettingsStore(state => state.hidePrivate);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const [all, setAll] = useState(false);
  const { history, item } = stock;
  const entries = [...history].reverse();
  const shown = all ? entries : entries.slice(0, FIRST_ROWS);

  const getLabel = (entry: InventoryHistoryEntry) => {
    if (entry.kind === 'restock') return 'Restocked';
    if (entry.kind === 'set') return entry.key === history[0].key ? 'Added' : 'Corrected';
    const behavior = behaviors.find(candidate => candidate.id === entry.behaviorId);
    return behavior && !(hidePrivate && behavior.private) ? behavior.name : 'Used';
  };
  const getWhen = (ts: number) =>
    `${describeDay(toDateString(new Date(ts), dayCutoffHour), dayCutoffHour)}, ${formatTime(ts)}`;

  if (entries.length === 0) return null;
  return (
    <>
      <Text style={styles.section}>History</Text>
      <View style={styles.box}>
        {shown.map((entry, index) => (
          <View
            key={entry.key}
            style={[styles.row, index > 0 && styles.divider]}
          >
            <Text
              style={styles.label}
              numberOfLines={1}
            >
              {getLabel(entry)}
            </Text>
            <Text
              style={styles.when}
              numberOfLines={1}
            >
              {getWhen(entry.ts)}
            </Text>
            <Text
              style={[styles.delta, entry.delta > 0 && styles.deltaUp]}
              numberOfLines={1}
            >
              {`${entry.delta > 0 ? '+' : entry.delta < 0 ? '−' : ''}${formatAmount(Math.abs(entry.delta))} ${item.unit}`}
            </Text>
          </View>
        ))}
      </View>
      {!all && entries.length > FIRST_ROWS && (
        <Button
          variant="ghost"
          onPress={() => setAll(true)}
        >
          {`Show all ${entries.length}`}
        </Button>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  section: { color: Colors.text.muted, fontSize: 13, fontWeight: '600', marginTop: 4 },
  box: { backgroundColor: Colors.bg.card, borderRadius: 14, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  divider: { borderTopWidth: 1, borderTopColor: Colors.bg.input },
  label: { flex: 1, color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
  when: { flexShrink: 0, color: Colors.text.muted, fontSize: 13 },
  delta: {
    flexShrink: 0,
    minWidth: 52,
    textAlign: 'right',
    color: Colors.text.secondary,
    fontSize: 14,
    fontWeight: '700',
  },
  deltaUp: { color: Colors.type.desirable },
});
