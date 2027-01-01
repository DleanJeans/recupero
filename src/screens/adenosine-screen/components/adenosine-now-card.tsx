import React from 'react';
import { StyleSheet, View } from 'react-native';
import { NEED_TONE_COLORS } from '../../../components/needs/need-bar-row';
import { Text } from '../../../components/text';
import type { useAdenosine } from '../../../hooks/use-adenosine';
import type { useAdenosineTonight } from '../../../hooks/use-adenosine-tonight';
import { useAdenosineStore } from '../../../store/adenosine-store';
import {
  ADENOSINE_AMBER_RATIO,
  formatAdenosineHours,
  getAdenosineTone,
  MAX_AWAKE_GAP_HOURS,
} from '../../../utils/adenosine-utils';
import { Colors } from '../../../utils/colors';
import { formatTime } from '../../../utils/time-utils';

/** Slanted stripes of the part of the bar still to come tonight. */
const STRIPE_STEP = 7;
const STRIPE_MAX = 80;

interface AdenosineNowCardProps {
  adenosine: ReturnType<typeof useAdenosine>;
  tonight: ReturnType<typeof useAdenosineTonight>;
}

/** Buildup now as a big number and bar, and what it comes to tonight if you stay up until your usual bedtime. */
export function AdenosineNowCard({ adenosine, tonight }: AdenosineNowCardProps) {
  const maxHours = useAdenosineStore(state => state.maxHours);
  const { hours } = adenosine;
  if (hours == null) {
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
  const tonightColor = tonight && NEED_TONE_COLORS[getAdenosineTone(tonight.hours, maxHours)];
  const over = hours - maxHours;
  const width = (value: number) => `${Math.max(2, Math.min(1, value / maxHours) * 100)}%` as const;

  return (
    <View style={styles.card}>
      <View style={styles.big}>
        <Text
          style={[styles.bigValue, { color }]}
          numberOfLines={1}
        >
          {formatAdenosineHours(hours)}
        </Text>
        <View style={styles.bigLabels}>
          <Text
            style={styles.label}
            numberOfLines={1}
          >
            built up
          </Text>
          {over >= 0.25 && (
            <Text
              style={styles.over}
              numberOfLines={1}
            >{`${formatAdenosineHours(over)} over max`}</Text>
          )}
        </View>
        {tonight && (
          <View style={styles.tonight}>
            <Text
              style={[styles.tonightValue, { color: tonightColor }]}
              numberOfLines={1}
            >
              {formatAdenosineHours(tonight.hours)}
            </Text>
            <Text
              style={styles.tonightLabel}
              numberOfLines={1}
            >
              {`tonight, ${formatTime(tonight.at)}`}
            </Text>
          </View>
        )}
      </View>
      <View style={styles.track}>
        {tonight && hours < maxHours && (
          <View style={[styles.ahead, { width: width(tonight.hours) }]}>
            {Array.from({ length: STRIPE_MAX }, (_, i) => (
              <View
                key={`stripe-${i * STRIPE_STEP}`}
                style={[styles.stripe, { left: i * STRIPE_STEP, backgroundColor: tonightColor }]}
              />
            ))}
          </View>
        )}
        <View style={[styles.fill, { width: width(hours), backgroundColor: color }]} />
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
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 8,
  },
  empty: { color: Colors.text.muted, fontSize: 13, lineHeight: 18, paddingVertical: 4 },
  big: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bigValue: { fontSize: 40, fontWeight: '800', flexShrink: 0 },
  bigLabels: { flexShrink: 1 },
  label: { color: Colors.text.muted, fontSize: 14 },
  over: { color: Colors.typeText.undesirable, fontSize: 12, fontWeight: '800' },
  tonight: { marginLeft: 'auto', alignItems: 'flex-end', flexShrink: 0 },
  tonightValue: { fontSize: 24, fontWeight: '800' },
  tonightLabel: { color: Colors.text.muted, fontSize: 12 },
  track: {
    height: 14,
    borderRadius: 7,
    backgroundColor: Colors.bg.input,
    overflow: 'hidden',
    marginTop: 6,
  },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 7 },
  ahead: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden', opacity: 0.55 },
  stripe: { position: 'absolute', top: -4, bottom: -4, width: 3, transform: [{ rotate: '25deg' }] },
  tick: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: 'rgba(255,255,255,0.35)' },
  scale: { height: 16, marginTop: 3 },
  scaleText: { position: 'absolute', color: Colors.text.faint, fontSize: 11 },
  scaleStart: { left: 0 },
  scaleMid: { transform: [{ translateX: -10 }] },
  scaleEnd: { right: 0 },
});
