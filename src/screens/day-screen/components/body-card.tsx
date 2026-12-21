import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { WEIGHT_COLOR } from '../../../components/measurements/measurement-chart';
import { NeedLineChart } from '../../../components/needs/charts/need-line-chart';
import { Text } from '../../../components/text';
import { useRecoveryContext } from '../../../hooks/use-recovery-context';
import { useMeasurementsStore } from '../../../store/measurements-store';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import {
  BUILT_IN_MEASUREMENTS,
  changeSince,
  formatChange,
  formatMeasuredAgo,
  formatMeasurement,
  getEnabledDefs,
  getLatest,
  getSeries,
  isTowardGoal,
  WEIGHT_ID,
  weeklyAverageLine,
} from '../../../utils/measurement-utils';
import { summarizeReadiness } from '../../../utils/muscle-utils';
import { STATS_SIDE_INSET } from '../../../utils/stats-layout-utils';

const MONTH_MS = 30 * 24 * 60 * 60 * 1000;

/** Latest weight and its 30-day change on the Stats tab; opens the Body screen. */
export function BodyCard() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const entries = useMeasurementsStore(state => state.entries);
  const units = useMeasurementsStore(state => state.units);
  const direction = useMeasurementsStore(state => state.goalDirection);
  const enabledIds = useMeasurementsStore(state => state.enabledIds);
  const splitIds = useMeasurementsStore(state => state.splitIds);
  const customDefs = useMeasurementsStore(state => state.customDefs);
  const { ctx: recovery, active: recoveryOn } = useRecoveryContext();
  const now = Date.now();
  const weights = useMemo(() => getSeries(entries, WEIGHT_ID), [entries]);
  const latest = getLatest(weights);
  const change = changeSince(weights, now - MONTH_MS);
  const good = change != null && isTowardGoal(change, BUILT_IN_MEASUREMENTS[0], direction) === true;
  const spark = useMemo(() => weeklyAverageLine(weights).filter(point => point.x >= now - MONTH_MS), [weights, now]);
  const summary = recoveryOn
    ? summarizeReadiness(getEnabledDefs(enabledIds, customDefs, splitIds), recovery, now)
    : undefined;
  const readyText = summary && summary.tracked > 0 ? ` · ${summary.readyNow} of ${summary.tracked} ready` : '';
  const sparkRange = useMemo(() => {
    const ys = spark.map(point => point.y);
    return ys.length ? { min: Math.min(...ys) - 0.1, max: Math.max(...ys) + 0.1 } : { min: 0, max: 1 };
  }, [spark]);

  return (
    <Pressable
      style={styles.card}
      onPress={() => navigation.navigate('Measurements')}
      accessibilityRole="button"
      accessibilityLabel="Body measurements"
    >
      <Text style={styles.emoji}>📏</Text>
      <View style={styles.text}>
        {latest ? (
          <>
            <Text
              style={styles.value}
              numberOfLines={1}
            >
              {formatMeasurement(latest.value, 'kg', units)}
              {change != null && (
                <Text
                  style={[styles.change, good && styles.good]}
                >{`  ${formatChange(change, 'kg', units)} in 30 days`}</Text>
              )}
            </Text>
            <Text
              style={styles.sub}
              numberOfLines={1}
            >
              {`Body · weighed ${formatMeasuredAgo(latest.ts, now)}${readyText}`}
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.value}>Body</Text>
            <Text style={styles.sub}>Log your weight and measurements</Text>
          </>
        )}
      </View>
      {spark.length > 1 && (
        <View style={styles.spark}>
          <NeedLineChart
            xMin={spark[0].x}
            xMax={spark[spark.length - 1].x}
            yMin={sparkRange.min}
            yMax={sparkRange.max}
            height={32}
            series={[{ key: 'w', color: WEIGHT_COLOR, points: spark }]}
          />
        </View>
      )}
      <Ionicons
        name="chevron-forward"
        size={16}
        color={Colors.text.faint}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginHorizontal: STATS_SIDE_INSET,
    marginTop: 4,
  },
  emoji: { fontSize: 22 },
  text: { flex: 1, minWidth: 0 },
  value: { color: Colors.text.primary, fontSize: 16, fontWeight: '700' },
  change: { color: Colors.text.muted, fontSize: 12, fontWeight: '700' },
  good: { color: Colors.type.desirable },
  sub: { color: Colors.text.faint, fontSize: 12 },
  spark: { width: 80, flexShrink: 0 },
});
