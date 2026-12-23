import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { CopingUrgeItem } from '../../hooks/use-coping-urges';
import { useCravingsStore } from '../../store/cravings-store';
import { Colors } from '../../utils/colors';
import { getUrgeChartData, type UrgeHistoryKind } from '../../utils/urge-utils';
import { NeedLineChart } from '../needs/charts/need-line-chart';
import { Text } from '../text';

const HOURS = 72;

export const URGE_HISTORY_COLORS: Record<UrgeHistoryKind, string> = {
  checkIn: '#fb923c',
  rodeOut: Colors.type.desirable,
  did: Colors.type.undesirable,
};

const X_LABELS = [
  { x: -72, label: '3d ago' },
  { x: -48, label: '2d ago' },
  { x: -24, label: '1d ago' },
  { x: 0, label: 'Now' },
];

interface UrgeLevelChartProps {
  item: CopingUrgeItem;
  now: number;
}

/** The urge's level over the last 3 days, with its line dashed and a dot for each check-in, ride-out and log. */
export function UrgeLevelChart({ item, now }: UrgeLevelChartProps) {
  const cravings = useCravingsStore(state => state.cravings);
  const checkIns = useCravingsStore(state => state.urgeCheckIns);
  const { urge, behavior } = item;
  const data = useMemo(
    () => getUrgeChartData(urge, behavior.logs, cravings, checkIns, now, HOURS),
    [urge, behavior.logs, cravings, checkIns, now],
  );

  return (
    <View style={styles.card}>
      <NeedLineChart
        xMin={-HOURS}
        xMax={0}
        height={120}
        series={[{ key: 'level', color: URGE_HISTORY_COLORS.checkIn, points: data.points }]}
        guideY={urge.line}
        guideColor={Colors.text.muted}
        dots={data.dots.map(dot => ({ key: dot.key, x: dot.x, y: dot.y, color: URGE_HISTORY_COLORS[dot.kind] }))}
        xLabels={X_LABELS}
      />
      <View style={styles.legend}>
        <Legend
          color={URGE_HISTORY_COLORS.checkIn}
          label="You checked in"
        />
        <Legend
          color={URGE_HISTORY_COLORS.rodeOut}
          label="Rode it out"
        />
        <Legend
          color={URGE_HISTORY_COLORS.did}
          label="Gave in"
        />
      </View>
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text
        style={styles.legendText}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    padding: 10,
    gap: 8,
  },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { color: Colors.text.muted, fontSize: 11 },
});
