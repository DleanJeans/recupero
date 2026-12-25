import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMinuteTick } from '../../hooks/use-minute-tick';
import type { InventoryStock } from '../../types/inventory';
import { Colors } from '../../utils/colors';
import { MS_PER_DAY } from '../../utils/date-utils';
import { getDashes, getStockChart, getStockColor } from '../../utils/inventory-utils';
import { NeedLineChart } from '../needs/charts/need-line-chart';
import { Text } from '../text';

const DASHES = 12;

const formatEmptyDay = (ts: number) =>
  new Date(ts).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

/** What was left over the last weeks, and a dashed line to when it runs out. Nothing when no behavior uses it. */
export function StockChart({ stock }: { stock: InventoryStock }) {
  const now = useMinuteTick();
  const chart = useMemo(() => getStockChart(stock, now), [stock, now]);
  if (!chart) return null;
  const color = getStockColor(stock);
  const daysAgo = Math.max(1, Math.round((now - chart.from) / MS_PER_DAY));
  const daysAhead = Math.round((chart.to - now) / MS_PER_DAY);
  return (
    <View
      style={styles.card}
      accessible
      accessibilityLabel="Amount left over the last weeks and until it runs out"
    >
      <NeedLineChart
        xMin={chart.from}
        xMax={chart.to}
        yMin={0}
        yMax={Math.max(stock.item.full, ...chart.past.map(point => point.y))}
        height={104}
        series={[
          { key: 'past', color, points: chart.past },
          ...getDashes(chart.ahead, DASHES).map((points, index) => ({ key: `ahead-${index}`, color, points })),
        ]}
        dots={[{ key: 'now', x: now, y: stock.left, color: Colors.text.primary }]}
      />
      <View style={styles.labels}>
        <Text style={styles.label}>{daysAgo === 1 ? '1 day ago' : `${daysAgo} days ago`}</Text>
        <Text style={styles.label}>
          {chart.emptyAt != null ? `Empty ${formatEmptyDay(chart.emptyAt)}` : `In ${daysAhead} days`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.bg.card, borderRadius: 14, padding: 12, gap: 8 },
  labels: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { color: Colors.text.muted, fontSize: 12 },
});
