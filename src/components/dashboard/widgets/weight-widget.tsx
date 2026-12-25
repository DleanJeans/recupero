import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useMinuteTick } from '../../../hooks/use-minute-tick';
import { useMeasurementsStore } from '../../../store/measurements-store';
import type { DashboardWidget } from '../../../types/dashboard';
import type { RootStackParamList } from '../../../types/navigation';
import { MS_PER_DAY } from '../../../utils/date-utils';
import {
  changeSince,
  formatChange,
  formatMeasurement,
  getLatest,
  getSeries,
  WEIGHT_ID,
  weeklyAverageLine,
} from '../../../utils/measurement-utils';
import { WEIGHT_COLOR } from '../../measurements/measurement-chart';
import { NeedLineChart } from '../../needs/charts/need-line-chart';
import { WidgetHint } from '../widget-hint';
import { widgetStyles } from '../widget-styles';
import { WidgetTitle } from '../widget-title';
import { WidgetValue } from '../widget-value';

const CHART_HEIGHT = { small: 34, wide: 34, large: 160 } as const;

/** Latest weight, its 30-day change and the weekly average line. */
export function WeightWidget({ widget }: { widget: DashboardWidget }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const entries = useMeasurementsStore(state => state.entries);
  const units = useMeasurementsStore(state => state.units);
  const from = useMinuteTick() - 30 * MS_PER_DAY;
  const weights = useMemo(() => getSeries(entries, WEIGHT_ID), [entries]);
  const latest = getLatest(weights);
  const change = changeSince(weights, from);
  const line = useMemo(() => weeklyAverageLine(weights).filter(point => point.x >= from), [weights, from]);
  const ys = line.map(point => point.y);
  return (
    <Pressable
      style={widgetStyles.fill}
      onPress={() => navigation.navigate('Measurements')}
      accessibilityRole="button"
      accessibilityLabel="Weight"
    >
      <WidgetTitle
        icon="⚖️"
        title="Weight"
        right={change != null ? formatChange(change, 'kg', units) : undefined}
      />
      {latest ? (
        <>
          {line.length > 1 && (
            <View style={styles.chart}>
              <NeedLineChart
                xMin={line[0].x}
                xMax={line[line.length - 1].x}
                yMin={Math.min(...ys) - 0.1}
                yMax={Math.max(...ys) + 0.1}
                height={CHART_HEIGHT[widget.size]}
                series={[{ key: 'weight', color: WEIGHT_COLOR, points: line }]}
              />
            </View>
          )}
          <WidgetValue
            value={formatMeasurement(latest.value, 'kg', units)}
            size={22}
          />
        </>
      ) : (
        <WidgetHint>Log your weight to see it here.</WidgetHint>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chart: { marginTop: 6 },
});
