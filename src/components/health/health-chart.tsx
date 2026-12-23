import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { HealthState } from '../../types/health-bar';
import { Colors } from '../../utils/colors';
import { HEALTH_BAR_IDS, HEALTH_BAR_INFO, HEALTH_LOW_LINE, MAX_HEALTH } from '../../utils/health-bar-utils';
import { getHealthChart, type HealthChartRange } from '../../utils/health-chart-utils';
import { NeedLineChart } from '../needs/charts/need-line-chart';
import { Text } from '../text';
import { HEALTH_LINE_COLORS } from './health-colors';

interface HealthChartProps {
  health: HealthState;
  range: HealthChartRange;
  now: number;
}

/** Both bars over a week or a month, with a dot for each give-in (on Mind) and workout (on Body). */
export function HealthChart({ health, range, now }: HealthChartProps) {
  const chart = useMemo(() => getHealthChart(health, range, now), [health, range, now]);
  return (
    <View style={styles.container}>
      <NeedLineChart
        xMin={chart.from}
        xMax={now}
        yMin={0}
        yMax={MAX_HEALTH}
        height={140}
        series={HEALTH_BAR_IDS.map(bar => ({ key: bar, color: HEALTH_LINE_COLORS[bar], points: chart.lines[bar] }))}
        guideY={HEALTH_LOW_LINE}
        guideColor={Colors.type.undesirable}
        dots={[
          ...chart.giveIns.map(dot => ({ ...dot, key: `g${dot.x}`, color: Colors.type.undesirable })),
          ...chart.workouts.map(dot => ({ ...dot, key: `w${dot.x}`, color: Colors.type.neutral })),
        ]}
        xLabels={chart.xLabels}
      />
      <View style={styles.legend}>
        {HEALTH_BAR_IDS.map(bar => (
          <Legend
            key={bar}
            color={HEALTH_LINE_COLORS[bar]}
            label={HEALTH_BAR_INFO[bar].label}
            line
          />
        ))}
        <Legend
          color={Colors.type.undesirable}
          label="Gave in"
        />
        <Legend
          color={Colors.type.neutral}
          label="Workout"
        />
      </View>
    </View>
  );
}

function Legend({ color, label, line }: { color: string; label: string; line?: boolean }) {
  return (
    <View style={styles.legendItem}>
      <View style={[line ? styles.line : styles.dot, { backgroundColor: color }]} />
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
  container: { gap: 8 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  line: { width: 12, height: 3, borderRadius: 2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { color: Colors.text.muted, fontSize: 11 },
});
