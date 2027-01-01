import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import { CueSectionLabel } from '../../../components/cues/cue-section-label';
import { NeedLineChart } from '../../../components/needs/charts/need-line-chart';
import { Text } from '../../../components/text';
import type { AdenosineChart } from '../../../hooks/use-adenosine-chart';
import { Colors } from '../../../utils/colors';

/** A rising trend means getting sleepier. */
const TREND_COLORS = { up: Colors.type.undesirable, down: Colors.type.desirable, flat: Colors.text.muted };

interface AdenosineGraphProps {
  chart: AdenosineChart;
  height: number;
  /** Share of the width its lines are drawn to. */
  reveal: SharedValue<number>;
  /** A tap plays last night's lines again. */
  onReplay: () => void;
}

/** Buildup over the look-back window with its daily trend. Nothing with too little sleep logged to draw. */
export function AdenosineGraph({ chart, height, reveal, onReplay }: AdenosineGraphProps) {
  if (chart.series[0].points.length < 2) return null;
  return (
    <View>
      <View style={styles.header}>
        <CueSectionLabel>{chart.title}</CueSectionLabel>
        {chart.perDay && (
          <Text
            style={[styles.perDay, { color: TREND_COLORS[chart.perDay.direction] }]}
            numberOfLines={1}
          >
            {chart.perDay.text}
          </Text>
        )}
      </View>
      <View style={styles.card}>
        <Pressable
          onPress={onReplay}
          accessibilityRole="button"
          accessibilityLabel="Replay last night on the graph"
        >
          <NeedLineChart
            xMin={chart.start}
            xMax={chart.end}
            yMin={0}
            yMax={chart.yMax}
            height={height}
            series={chart.series}
            guideY={chart.maxHours}
            guideColor={Colors.type.undesirable}
            shade={chart.shade}
            xLabels={chart.xLabels}
            markX={chart.nowLine}
            reveal={reveal}
          />
        </Pressable>
        <Text style={styles.hint}>
          Shaded = asleep · red = max · bright = trend
          {chart.hasTonight && ' · dashed = tonight'}
          {chart.hasGaps && ' · dotted = no sleep logged'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
  perDay: { fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'], paddingHorizontal: 4 },
  card: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    padding: 12,
    gap: 6,
  },
  hint: { color: Colors.text.faint, fontSize: 11 },
});
