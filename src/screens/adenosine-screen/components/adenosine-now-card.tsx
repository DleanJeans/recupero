import React from 'react';
import { StyleSheet, View } from 'react-native';
import { NEED_TONE_COLORS } from '../../../components/needs/need-bar-row';
import { Text } from '../../../components/text';
import type { useAdenosine } from '../../../hooks/use-adenosine';
import type { useAdenosineTonight } from '../../../hooks/use-adenosine-tonight';
import { useAdenosineStore } from '../../../store/adenosine-store';
import { formatAdenosineHours, getAdenosineTone, MAX_AWAKE_GAP_HOURS } from '../../../utils/adenosine-utils';
import { Colors } from '../../../utils/colors';
import { formatTime } from '../../../utils/time-utils';
import { AdenosineTodayBar } from './adenosine-today-bar';

interface AdenosineNowCardProps extends ReturnType<typeof useAdenosineTonight> {
  adenosine: ReturnType<typeof useAdenosine>;
}

/** All buildup now and at your usual bedtime tonight if you stay up until then, over a bar of today's alone. */
export function AdenosineNowCard({ adenosine, tonight, missedBedtime }: AdenosineNowCardProps) {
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
      <AdenosineTodayBar
        sleeps={adenosine.sleeps}
        now={adenosine.now}
        tonight={tonight}
        missedBedtime={missedBedtime}
      />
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
});
