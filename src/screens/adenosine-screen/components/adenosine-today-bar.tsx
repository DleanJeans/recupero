import React from 'react';
import { StyleSheet, View } from 'react-native';
import { NEED_TONE_COLORS } from '../../../components/needs/need-bar-row';
import { Text } from '../../../components/text';
import type { useAdenosineTonight } from '../../../hooks/use-adenosine-tonight';
import { useAdenosineStore } from '../../../store/adenosine-store';
import { useSettingsStore } from '../../../store/settings-store';
import { getTodayBuildup } from '../../../utils/adenosine-today-utils';
import { type AdenosineState, formatAdenosineHours, getAdenosineTone, riseAwake } from '../../../utils/adenosine-utils';
import { Colors } from '../../../utils/colors';
import { formatTime } from '../../../utils/time-utils';

const MS_PER_HOUR = 3_600_000;
/** Slanted stripes of the part of the day still to come. */
const STRIPE_STEP = 7;
const STRIPE_MAX = 120;
/** So the bar shows something right after waking up. */
const MIN_FILL_PERCENT = 2;

interface AdenosineTodayBarProps extends ReturnType<typeof useAdenosineTonight> {
  sleeps: AdenosineState['sleeps'];
  now: number;
}

/** Today's buildup alone, on a bar that runs by the clock from first waking up to your usual bedtime. */
export function AdenosineTodayBar({ sleeps, now, tonight, missedBedtime }: AdenosineTodayBarProps) {
  const model = useAdenosineStore(state => state.model);
  const maxHours = useAdenosineStore(state => state.maxHours);
  const clearPerHour = useAdenosineStore(state => state.clearPerHour);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const settings = { model, maxHours, clearPerHour };
  const today = getTodayBuildup(sleeps, settings, dayCutoffHour, now);
  if (!today) return null;

  const toneColor = (hours: number) => NEED_TONE_COLORS[getAdenosineTone(hours, maxHours)];
  // With no usual bedtime known, the bar is as long as the hours to red.
  const end = tonight?.at ?? (missedBedtime ? now : Math.max(now, today.wokeAt + maxHours * MS_PER_HOUR));
  const atEnd = riseAwake(today.hours, (end - now) / MS_PER_HOUR, settings);
  const place = (ts: number) =>
    Math.min(100, Math.max(0, ((ts - today.wokeAt) / Math.max(1, end - today.wokeAt)) * 100));
  const endLabel = tonight
    ? `Bed ${formatTime(tonight.at)}`
    : missedBedtime
      ? `Now, ${formatAdenosineHours((now - missedBedtime) / MS_PER_HOUR)} past bed`
      : end > now
        ? formatTime(end)
        : 'Now';

  return (
    <View>
      <View style={styles.numbers}>
        <Text
          style={styles.label}
          numberOfLines={1}
        >
          <Text style={[styles.value, { color: toneColor(today.hours) }]}>{formatAdenosineHours(today.hours)}</Text>
          {' today'}
        </Text>
        {tonight && (
          <Text
            style={styles.label}
            numberOfLines={1}
          >
            <Text style={[styles.value, { color: toneColor(atEnd) }]}>{formatAdenosineHours(atEnd)}</Text>
            {' by bedtime'}
          </Text>
        )}
      </View>
      <View style={styles.track}>
        {end > now && (
          <View style={styles.ahead}>
            {Array.from({ length: STRIPE_MAX }, (_, i) => (
              <View
                key={`stripe-${i * STRIPE_STEP}`}
                style={[styles.stripe, { left: i * STRIPE_STEP, backgroundColor: toneColor(atEnd) }]}
              />
            ))}
          </View>
        )}
        <View
          style={[
            styles.fill,
            { width: `${Math.max(MIN_FILL_PERCENT, place(now))}%`, backgroundColor: toneColor(today.hours) },
          ]}
        />
        {today.sleeps.map(sleep => (
          <View
            key={`sleep-${sleep.from}`}
            style={[styles.sleep, { left: `${place(sleep.from)}%`, width: `${place(sleep.to) - place(sleep.from)}%` }]}
          />
        ))}
        {missedBedtime != null && <View style={[styles.bedtime, { left: `${place(missedBedtime)}%` }]} />}
      </View>
      <View style={styles.ends}>
        <Text
          style={styles.end}
          numberOfLines={1}
        >
          {`Woke ${formatTime(today.wokeAt)}`}
        </Text>
        <Text
          style={styles.end}
          numberOfLines={1}
        >
          {endLabel}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  numbers: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 4,
  },
  label: { color: Colors.text.muted, fontSize: 13, flexShrink: 1 },
  value: { fontSize: 17, fontWeight: '800' },
  track: {
    height: 14,
    borderRadius: 7,
    backgroundColor: Colors.bg.input,
    overflow: 'hidden',
    marginTop: 4,
  },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 7 },
  sleep: { position: 'absolute', top: 0, bottom: 0, backgroundColor: '#4a7fc1' },
  bedtime: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: Colors.text.primary },
  ahead: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden', opacity: 0.55 },
  stripe: { position: 'absolute', top: -4, bottom: -4, width: 3, transform: [{ rotate: '25deg' }] },
  ends: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginTop: 3 },
  end: { color: Colors.text.faint, fontSize: 11, lineHeight: 14 },
});
