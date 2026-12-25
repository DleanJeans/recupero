import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { CopingUrgeItem } from '../../hooks/use-coping-urges';
import { useCravingsStore } from '../../store/cravings-store';
import { Colors } from '../../utils/colors';
import { formatBuildTime } from '../../utils/urge-utils';
import { CueSectionLabel } from '../cues/cue-section-label';
import { NeedLineChart } from '../needs/charts/need-line-chart';
import { NeedAmountDialog } from '../needs/need-amount-dialog';
import { Text } from '../text';
import { URGE_HISTORY_COLORS } from './urge-level-chart';

interface UrgeRateLearningProps {
  item: CopingUrgeItem;
}

/** Changes the chart shows, newest last. */
const MAX_POINTS = 50;

const START_LABELS = {
  manual: 'the time you set',
  gaps: 'your usual gap between give-ins',
  default: 'the default',
} as const;

/** "How it learned": hours from 0 to 100% after each check-in that changed it, with Set rate and Reset. */
export function UrgeRateLearning({ item }: UrgeRateLearningProps) {
  const setUrgeFullIn = useCravingsStore(state => state.setUrgeFullIn);
  const [editing, setEditing] = useState(false);
  const { urge, state } = item;
  const points = state.rateHistory.slice(-MAX_POINTS).map((point, index) => ({ x: index, y: point.fullInHours }));
  const values = points.map(point => point.y);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = Math.max(1, hi - lo);
  const color = URGE_HISTORY_COLORS.checkIn;
  const start = `${formatBuildTime(state.startHours)} from ${START_LABELS[state.startSource]}`;

  return (
    <View style={styles.container}>
      <CueSectionLabel>How it learned</CueSectionLabel>
      {points.length >= 2 ? (
        <NeedLineChart
          xMin={0}
          xMax={points.length - 1}
          yMin={lo - span * 0.25}
          yMax={hi + span * 0.25}
          height={80}
          series={[{ key: 'rate', color, points }]}
          guideY={state.startHours}
          guideColor={Colors.text.muted}
          dots={points.map(point => ({ key: `${point.x}`, x: point.x, y: point.y, color }))}
        />
      ) : null}
      <Text style={styles.text}>
        {state.learnedFrom === 0
          ? `Builds 0 to 100% in ${start}. Each check-in can move it by up to 15%.`
          : `Started at ${start}${points.length >= 2 ? ' (dashed)' : ''}. Now builds 0 to 100% in ${formatBuildTime(
              state.fullInHours,
            )}, after ${state.learnedFrom} check-in${state.learnedFrom === 1 ? '' : 's'} changed it.`}
      </Text>
      <View style={styles.buttons}>
        <SmallButton
          label="Set rate"
          onPress={() => setEditing(true)}
        />
        {urge.fullInHours != null ? (
          <SmallButton
            label="Reset to auto"
            onPress={() => setUrgeFullIn(urge.behaviorId, undefined)}
          />
        ) : null}
      </View>
      {editing ? (
        <NeedAmountDialog
          title="Hours from 0 to 100%"
          hint="How long this urge takes to build from nothing to full. Check-ins keep adjusting it from here."
          min={1}
          max={1440}
          suffix="h"
          initial={state.fullInHours}
          onSubmit={hours => {
            setEditing(false);
            setUrgeFullIn(urge.behaviorId, hours);
          }}
          onClose={() => setEditing(false)}
        />
      ) : null}
    </View>
  );
}

function SmallButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Text
        style={styles.buttonText}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6 },
  text: { color: Colors.text.muted, fontSize: 12, lineHeight: 17, paddingHorizontal: 4 },
  buttons: { flexDirection: 'row', gap: 8 },
  button: { borderRadius: 8, backgroundColor: Colors.bg.input, paddingHorizontal: 12, paddingVertical: 7 },
  buttonText: { color: Colors.text.secondary, fontSize: 12, fontWeight: '600' },
  pressed: { opacity: 0.7 },
});
