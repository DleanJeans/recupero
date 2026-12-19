import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../../utils/colors';
import type { MeasurementPoint } from '../../utils/measurement-utils';
import { weeklyAverageLine, withoutEarly } from '../../utils/measurement-utils';
import { type ChartDot, type ChartSeries, NeedLineChart } from '../needs/charts/need-line-chart';
import { Text } from '../text';

export const WEIGHT_COLOR = Colors.metadataBar[0];

interface MeasurementChartProps {
  /** All points (oldest first); the weekly average uses the days before the range too. */
  series: readonly MeasurementPoint[];
  from: number;
  now: number;
  height: number;
  color: string;
  /** Weight: faint dots for weigh-ins and a 7-day average line. Otherwise a plain line with dots. */
  trend?: boolean;
  /** Dashed goal line, in the stored unit. */
  goal?: number;
  /** Stored value to the number shown on the axis. */
  toShown: (value: number) => number;
  onDotPress?: (entryId: string) => void;
}

function shortDate(ts: number): string {
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** One measurement over the chosen range, with its top and bottom values on the left. */
export function MeasurementChart({
  series,
  from,
  now,
  height,
  color,
  trend,
  goal,
  toShown,
  onDotPress,
}: MeasurementChartProps) {
  const inRange = useMemo(() => series.filter(point => point.ts >= from), [series, from]);
  const { yMin, yMax, lines, dots } = useMemo(() => {
    const values = inRange.map(point => point.value);
    if (goal != null) values.push(goal);
    const lo = values.length ? Math.min(...values) : 0;
    const hi = values.length ? Math.max(...values) : 1;
    const pad = Math.max(0.3, (hi - lo) * 0.12);
    const average = trend ? weeklyAverageLine(series).filter(point => point.x >= from) : [];
    const chartLines: ChartSeries[] = trend
      ? [{ key: 'avg', color, points: average, width: 2.5 }]
      : [
          {
            key: 'line',
            color,
            // Early (pumped) readings stay off the line; they show as rings.
            points: withoutEarly(inRange).map(point => ({ x: point.ts, y: point.value })),
            width: 2,
          },
        ];
    const chartDots: ChartDot[] = inRange.map(point => ({
      key: point.entryId,
      x: point.ts,
      y: point.value,
      color: point.early ? Colors.type.neutral : trend ? `${color}66` : color,
      ...(point.early ? { hollow: true } : {}),
    }));
    return { yMin: lo - pad, yMax: hi + pad, lines: chartLines, dots: chartDots };
  }, [inRange, series, from, goal, trend, color]);

  if (inRange.length === 0) {
    return (
      <View style={[styles.box, styles.empty, { height: height + 16 }]}>
        <Text style={styles.emptyText}>Nothing logged in this range yet</Text>
      </View>
    );
  }

  return (
    <View style={styles.box}>
      <View style={styles.row}>
        <View style={[styles.axis, { height }]}>
          <Text
            style={styles.axisText}
            numberOfLines={1}
          >
            {toShown(yMax).toFixed(1)}
          </Text>
          <Text
            style={styles.axisText}
            numberOfLines={1}
          >
            {toShown(yMin).toFixed(1)}
          </Text>
        </View>
        <View style={styles.plot}>
          <NeedLineChart
            xMin={from}
            xMax={now}
            yMin={yMin}
            yMax={yMax}
            height={height}
            series={lines}
            guideY={goal}
            guideColor={Colors.text.light}
            dots={dots}
            onDotPress={onDotPress}
            xLabels={[
              { x: from, label: shortDate(from) },
              { x: now, label: 'Today' },
            ]}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: Colors.bg.input, borderRadius: 10, padding: 10 },
  row: { flexDirection: 'row', gap: 6 },
  axis: { justifyContent: 'space-between', minWidth: 30, flexShrink: 0 },
  axisText: { color: Colors.text.faint, fontSize: 10, textAlign: 'right' },
  plot: { flex: 1, minWidth: 0 },
  empty: { alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: Colors.text.faint, fontSize: 12 },
});
