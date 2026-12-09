import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import type { LogEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import type { CookSessionTotals } from '../../../utils/cook-race-utils';
import { formatClockDuration, formatCompactDate, formatTime } from '../../../utils/time-utils';

const COLLAPSED_COUNT = 3;

interface CookSessionListProps {
  logs: LogEntry[];
  totals: CookSessionTotals;
  /** The meal these logs belong to, so its own sessions can be marked. */
  batchId?: string;
}

/** Every log of the "Cooked as" behaviour, newest first, with the total cooking time under them. */
export function CookSessionList({ logs, totals, batchId }: CookSessionListProps) {
  const [expanded, setExpanded] = useState(false);
  const sorted = useMemo(() => [...logs].sort((a, b) => b.timestamp - a.timestamp), [logs]);
  if (sorted.length === 0 && totals.thisCookMs === 0) return null;
  const shown = expanded ? sorted : sorted.slice(0, COLLAPSED_COUNT);
  return (
    <View style={styles.wrap}>
      {shown.map(log => {
        const ms = log.endTimestamp != null && log.endTimestamp > log.timestamp ? log.endTimestamp - log.timestamp : 0;
        const own = batchId != null && log.cookBatchId === batchId;
        return (
          <View
            key={log.id}
            style={styles.row}
          >
            <Text
              style={[styles.date, own && styles.own]}
              numberOfLines={1}
            >
              {`${formatCompactDate(log.timestamp)} · ${formatTime(log.timestamp)}`}
            </Text>
            <Text
              style={[styles.duration, own && styles.own]}
              numberOfLines={1}
            >
              {ms > 0 ? formatClockDuration(ms) : '–'}
            </Text>
          </View>
        );
      })}
      {sorted.length > COLLAPSED_COUNT && (
        <Pressable
          onPress={() => setExpanded(value => !value)}
          hitSlop={6}
          accessibilityRole="button"
        >
          <Text style={styles.more}>{expanded ? 'Show less' : `Show all ${sorted.length}`}</Text>
        </Pressable>
      )}
      <View style={[styles.row, styles.totalRow]}>
        <Text
          style={styles.total}
          numberOfLines={1}
        >
          This cook
        </Text>
        <Text
          style={styles.totalValue}
          numberOfLines={1}
        >
          {formatClockDuration(totals.thisCookMs)}
        </Text>
      </View>
      <View style={styles.row}>
        <Text
          style={styles.date}
          numberOfLines={1}
        >
          All logs
        </Text>
        <Text
          style={styles.duration}
          numberOfLines={1}
        >
          {formatClockDuration(totals.allMs)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4, paddingTop: 8, marginTop: 8, borderTopWidth: 1, borderTopColor: Colors.border.default },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  totalRow: { marginTop: 2 },
  date: { flex: 1, color: Colors.text.muted, fontSize: 12 },
  duration: { color: Colors.text.muted, fontSize: 12, flexShrink: 0, minWidth: 56, textAlign: 'right' },
  own: { color: Colors.text.primary },
  more: { color: '#4ade80', fontSize: 12, fontWeight: '600' },
  total: { flex: 1, color: Colors.text.primary, fontSize: 13, fontWeight: '700' },
  totalValue: {
    color: '#4ade80',
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 0,
    minWidth: 56,
    textAlign: 'right',
  },
});
