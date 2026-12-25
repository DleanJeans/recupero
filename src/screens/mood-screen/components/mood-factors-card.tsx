import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import { FACTOR_DAYS, FACTOR_MIN_DAYS, formatMoodDiff, type MoodFactor } from '../../../utils/mood-utils';
import { MoodSection } from './mood-section';

/** Scale of the bars: at least this difference fills a side, so small ones look small. */
const MIN_SCALE = 0.6;

/** Behaviours, sleep, sunlight and people on better and worse days. Tap a row for the numbers. */
export function MoodFactorsCard({ factors }: { factors: readonly MoodFactor[] }) {
  const [openId, setOpenId] = useState<string>();
  const scale = Math.max(MIN_SCALE, ...factors.map(factor => Math.abs(factor.diff)));

  return (
    <MoodSection
      title="What goes with better days"
      detail={`${FACTOR_DAYS} days`}
    >
      {factors.length === 0 ? (
        <Text style={styles.hint}>
          Nothing stands out yet. It needs moods on at least {FACTOR_MIN_DAYS} days with something and {FACTOR_MIN_DAYS}{' '}
          days without it.
        </Text>
      ) : (
        <>
          <View>
            {factors.map(factor => {
              const better = factor.diff > 0;
              const open = factor.id === openId;
              return (
                <View key={factor.id}>
                  <Pressable
                    style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                    onPress={() => setOpenId(open ? undefined : factor.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`${factor.label}, ${formatMoodDiff(factor.diff)}`}
                    accessibilityState={{ expanded: open }}
                  >
                    <AppIcon
                      value={factor.behavior ? factor.behavior.icon : factor.icon}
                      fallback="⏱️"
                      size={16}
                    />
                    <Text
                      style={styles.label}
                      numberOfLines={1}
                    >
                      {factor.label}
                    </Text>
                    <View style={styles.track}>
                      <View style={styles.middle} />
                      <View
                        style={[
                          styles.bar,
                          better ? styles.better : styles.worse,
                          { width: `${(Math.abs(factor.diff) / scale) * 50}%` },
                        ]}
                      />
                    </View>
                    <Text
                      style={styles.diff}
                      numberOfLines={1}
                    >
                      {formatMoodDiff(factor.diff)}
                    </Text>
                  </Pressable>
                  {open ? (
                    <Text style={styles.open}>
                      {factor.withDays} days with it averaged {factor.withAverage.toFixed(1)} out of 5.{' '}
                      {factor.withoutDays} days without it averaged {factor.withoutAverage.toFixed(1)}.
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </View>
          <Text style={styles.hint}>
            Days with it against days without, on the 1 to 5 scale. This shows what goes together, not what causes it.
          </Text>
        </>
      )}
    </MoodSection>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40 },
  pressed: { opacity: 0.72 },
  label: { width: 104, flexShrink: 0, color: Colors.text.primary, fontSize: 14 },
  track: { flex: 1, minWidth: 0, height: 12 },
  middle: { position: 'absolute', left: '50%', top: 0, bottom: 0, width: 1, backgroundColor: Colors.border.light },
  bar: { position: 'absolute', top: 0, bottom: 0 },
  better: {
    left: '50%',
    backgroundColor: Colors.moodLevel[4],
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
  },
  worse: { right: '50%', backgroundColor: Colors.moodLevel[1], borderTopLeftRadius: 4, borderBottomLeftRadius: 4 },
  diff: {
    minWidth: 34,
    flexShrink: 0,
    color: Colors.text.primary,
    fontSize: 13.5,
    fontWeight: '700',
    textAlign: 'right',
  },
  open: {
    color: Colors.text.secondary,
    backgroundColor: Colors.bg.input,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 6,
    fontSize: 13,
    lineHeight: 18,
  },
  hint: { color: Colors.text.muted, fontSize: 12.5, lineHeight: 17 },
});
