import React from 'react';
import { StyleSheet, View } from 'react-native';
import { NEED_TONE_COLORS } from '../../../components/needs/need-bar-row';
import { Text } from '../../../components/text';
import type { useAdenosine } from '../../../hooks/use-adenosine';
import { useAdenosineStore } from '../../../store/adenosine-store';
import {
  ADENOSINE_AMBER_RATIO,
  formatAdenosineHours,
  formatRedSince,
  getAdenosineTone,
  MAX_AWAKE_GAP_HOURS,
} from '../../../utils/adenosine-utils';
import { Colors } from '../../../utils/colors';
import { formatDuration, formatTime } from '../../../utils/time-utils';

const MS_PER_HOUR = 3_600_000;

interface AdenosineNowCardProps {
  adenosine: ReturnType<typeof useAdenosine>;
}

/** Buildup now as a big number and bar, with what's left from last night and how much sleep clears it. */
export function AdenosineNowCard({ adenosine }: AdenosineNowCardProps) {
  const maxHours = useAdenosineStore(state => state.maxHours);
  const model = useAdenosineStore(state => state.model);
  const { hours, wokeAt, leftover, hitMaxAt, redAt, sleepToClearMs, now } = adenosine;
  if (hours == null || wokeAt == null) {
    return (
      <View style={styles.card}>
        <Text style={styles.empty}>
          No sleep logged in the last {MAX_AWAKE_GAP_HOURS / 24} days. Log a sleep (any behaviour that fills Brain
          Energy by time) to start counting.
        </Text>
      </View>
    );
  }
  const color = NEED_TONE_COLORS[getAdenosineTone(hours, maxHours)];
  const over = hours - maxHours;
  const rows: Array<{ label: string; value: string; color?: string }> = [
    { label: 'Left over from last sleep', value: formatAdenosineHours(leftover ?? 0) },
    {
      label: `Awake since ${formatTime(wokeAt)}`,
      // On the curve the longer you're up the less each hour adds, so these hours aren't a term in a sum.
      value: `${model === 'linear' ? '+' : ''}${formatAdenosineHours((now - wokeAt) / MS_PER_HOUR)}`,
    },
    hitMaxAt != null
      ? { label: 'Hit max (red)', value: formatRedSince(hitMaxAt, now, ts => formatTime(ts), formatDuration) }
      : { label: 'Red at', value: redAt != null ? formatTime(redAt) : '–' },
    {
      label: model === 'curve' ? 'Sleep to feel rested' : 'Sleep to clear it all',
      value:
        sleepToClearMs != null && sleepToClearMs >= 60_000
          ? formatDuration(sleepToClearMs)
          : model === 'curve'
            ? 'Already rested'
            : 'Nothing to clear',
      color: Colors.typeText.desirable,
    },
  ];

  return (
    <View style={styles.card}>
      <View style={styles.big}>
        <Text
          style={[styles.bigValue, { color }]}
          numberOfLines={1}
        >
          {formatAdenosineHours(hours)}
        </Text>
        <Text
          style={styles.bigLabel}
          numberOfLines={1}
        >
          built up
        </Text>
        <View style={styles.spacer} />
        {over >= 0.25 && (
          <View style={styles.overPill}>
            <Text
              style={styles.overText}
              numberOfLines={1}
            >{`${formatAdenosineHours(over)} over max`}</Text>
          </View>
        )}
      </View>
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            { width: `${Math.max(2, Math.min(1, hours / maxHours) * 100)}%`, backgroundColor: color },
          ]}
        />
        <View style={[styles.tick, { left: '50%' }]} />
        <View style={[styles.tick, { left: `${ADENOSINE_AMBER_RATIO * 100}%` }]} />
      </View>
      <View style={styles.scale}>
        <Text style={[styles.scaleText, styles.scaleStart]}>0h</Text>
        <Text style={[styles.scaleText, styles.scaleMid, { left: '50%' }]}>{formatAdenosineHours(maxHours / 2)}</Text>
        <Text style={[styles.scaleText, styles.scaleMid, { left: `${ADENOSINE_AMBER_RATIO * 100}%` }]}>
          {formatAdenosineHours(maxHours * ADENOSINE_AMBER_RATIO)}
        </Text>
        <Text style={[styles.scaleText, styles.scaleEnd]}>{formatAdenosineHours(maxHours)}</Text>
      </View>
      {rows.map(row => (
        <View
          key={row.label}
          style={styles.kv}
        >
          <Text
            style={styles.kvLabel}
            numberOfLines={1}
          >
            {row.label}
          </Text>
          <Text
            style={[styles.kvValue, row.color != null && { color: row.color }]}
            numberOfLines={1}
          >
            {row.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    padding: 12,
  },
  empty: { color: Colors.text.muted, fontSize: 13, lineHeight: 18 },
  big: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  bigValue: { fontSize: 40, fontWeight: '800', flexShrink: 0 },
  bigLabel: { color: Colors.text.muted, fontSize: 14, flexShrink: 0 },
  spacer: { flex: 1 },
  overPill: {
    alignSelf: 'center',
    height: 24,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: Colors.typeBtn.undesirable,
    justifyContent: 'center',
    flexShrink: 0,
  },
  overText: { color: Colors.typeText.undesirable, fontSize: 12, fontWeight: '800' },
  track: {
    height: 14,
    borderRadius: 7,
    backgroundColor: Colors.bg.input,
    overflow: 'hidden',
    marginTop: 10,
  },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 7 },
  tick: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: 'rgba(255,255,255,0.35)' },
  scale: { height: 16, marginTop: 3, marginBottom: 4 },
  scaleText: { position: 'absolute', color: Colors.text.faint, fontSize: 11 },
  scaleStart: { left: 0 },
  scaleMid: { transform: [{ translateX: -10 }] },
  scaleEnd: { right: 0 },
  kv: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border.default,
  },
  kvLabel: { color: Colors.text.muted, fontSize: 14, flexShrink: 1 },
  kvValue: { color: Colors.text.primary, fontSize: 14, fontWeight: '700', flexShrink: 0 },
});
