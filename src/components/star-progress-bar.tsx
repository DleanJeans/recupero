import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useBehaviorIdentities } from '../hooks/use-behavior-identities';
import { useSettingsStore } from '../store/settings-store';
import type { BehaviorEntry } from '../types/behavior';
import { Colors } from '../utils/colors';
import {
  getLogCountForPeriod,
  getNextStarThreshold,
  getStarPeriod,
  getStarProgressLabel,
  getStarProgressSegments,
  getStarProgressValue,
  getThresholds,
} from '../utils/star-utils';
import { IdentityIcons } from './identity/identity-icons';
import { Text } from './text';

interface Props {
  behavior: BehaviorEntry;
  /** Anchor date (YYYY-MM-DD) whose star period is evaluated. */
  dateStr: string;
  todayStr: string;
  /** Column widths shared with the XP bar above, from getCardBarColumns. */
  labelWidth: number;
  valueWidth: number;
}

/** Segmented "Today" bar that sits under the XP bar on the home card:
 *  one segment per target, in the colour of the identity its logs vote for, with the threshold count above each
 *  segment's end. Renders nothing for behaviors without thresholds. */
export function StarProgressBar({ behavior, dateStr, todayStr, labelWidth, valueWidth }: Props) {
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  const thresholds = getThresholds(behavior);
  const period = getStarPeriod(behavior);
  const logCount = useMemo(
    () => getLogCountForPeriod(behavior, period, dateStr, dayCutoffHour),
    [behavior, period, dateStr, dayCutoffHour],
  );
  const segments = useMemo(
    () => (thresholds ? getStarProgressSegments(logCount, thresholds) : []),
    [logCount, thresholds],
  );

  const identities = useBehaviorIdentities(behavior);

  if (!thresholds || segments.length === 0) return null;

  const next = getNextStarThreshold(logCount, thresholds);
  const label = getStarProgressLabel(period, dateStr, todayStr);
  const color = identities[0]?.color ?? Colors.star.filled;

  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${label}: ${logCount} of ${next} logs${identities.length > 0 ? `, votes for ${identities.map(({ text }) => text).join(', ')}` : ''}`}
    >
      <View style={styles.row}>
        <View style={{ width: labelWidth }} />
        <View style={styles.segments}>
          {segments.map((segment, i) => (
            <Text
              key={i}
              style={[styles.mark, { flex: segment.span }, segment.hit && [styles.markHit, { color }]]}
              numberOfLines={1}
            >
              {segment.label}
            </Text>
          ))}
        </View>
        <View style={{ minWidth: valueWidth }} />
      </View>
      <View style={styles.row}>
        {identities.length > 0 ? (
          <View style={{ width: labelWidth }}>
            <IdentityIcons
              identities={identities}
              size={14}
              max={2}
            />
          </View>
        ) : (
          <Text style={[styles.label, { width: labelWidth }]}>{label}</Text>
        )}
        <View style={styles.segments}>
          {segments.map((segment, i) => (
            <View
              key={i}
              style={[styles.track, { flex: segment.span }]}
            >
              <View style={[styles.fill, { width: `${segment.fill * 100}%`, backgroundColor: color }]} />
            </View>
          ))}
        </View>
        <Text
          style={[styles.value, { minWidth: valueWidth }]}
          numberOfLines={1}
        >
          {getStarProgressValue(behavior, dateStr, dayCutoffHour, identities.length > 0)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  label: {
    color: Colors.text.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  segments: {
    flex: 1,
    flexDirection: 'row',
    gap: 3,
  },
  mark: {
    minWidth: 0,
    color: Colors.text.faint,
    fontSize: 9,
    lineHeight: 11,
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
  },
  markHit: {
    fontWeight: '700',
  },
  track: {
    height: 4,
    backgroundColor: Colors.border.default,
    borderRadius: 2,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
  value: {
    color: Colors.text.faint,
    fontSize: 10,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
