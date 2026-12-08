import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { useAdenosine } from '../../hooks/use-adenosine';
import { useAdenosineStore } from '../../store/adenosine-store';
import { ADENOSINE_AMBER_RATIO, formatAdenosineHours, getAdenosineTone } from '../../utils/adenosine-utils';
import { Colors } from '../../utils/colors';
import { PANEL_EXTRA_ROWS } from '../../utils/need-utils';
import { formatDuration, formatTime } from '../../utils/time-utils';
import { Text } from '../text';
import { NEED_TONE_COLORS } from './need-bar-row';

interface AdenosineBarRowProps {
  adenosine: ReturnType<typeof useAdenosine>;
  onPress: () => void;
}

/** Adenosine buildup in hours, full and red at the max; a "+Nh" chip shows how far past it. */
export function AdenosineBarRow({ adenosine, onPress }: AdenosineBarRowProps) {
  const maxHours = useAdenosineStore(state => state.maxHours);
  const { hours, sleepToClearMs, redAt } = adenosine;
  const model = useAdenosineStore(state => state.model);
  const { emoji, label } = PANEL_EXTRA_ROWS.adenosine;
  const tone = hours == null ? undefined : getAdenosineTone(hours, maxHours);
  const color = tone ? NEED_TONE_COLORS[tone] : Colors.text.faint;
  const over = hours != null && hours - maxHours >= 0.25 ? hours - maxHours : 0;
  let detail = 'Log a sleep to start counting';
  if (hours != null && hours >= maxHours) {
    const sleep = formatDuration(sleepToClearMs ?? 0);
    detail = model === 'curve' ? `${sleep} of sleep to feel rested` : `${sleep} of sleep clears it`;
  } else if (redAt != null) detail = `Red at ${formatTime(redAt)}`;
  else if (hours != null) detail = 'Rested';

  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label} ${hours == null ? 'unknown' : `${formatAdenosineHours(hours)} of ${maxHours}h`}`}
    >
      <View style={styles.main}>
        <Text style={styles.emoji}>{emoji}</Text>
        <Text
          style={styles.label}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {label}
        </Text>
        <View style={styles.trackWrap}>
          <View style={styles.track}>
            {hours != null && (
              <View
                style={[
                  styles.fill,
                  { width: `${Math.max(2, Math.min(1, hours / maxHours) * 100)}%`, backgroundColor: color },
                ]}
              />
            )}
            <View style={[styles.tick, { left: '50%' }]} />
            <View style={[styles.tick, { left: `${ADENOSINE_AMBER_RATIO * 100}%` }]} />
          </View>
          {over > 0 && (
            <View style={styles.chip}>
              <Text
                style={styles.chipText}
                numberOfLines={1}
              >{`+${formatAdenosineHours(over)}`}</Text>
            </View>
          )}
        </View>
        <Text
          numberOfLines={1}
          style={[styles.value, { color }]}
        >
          {hours == null ? '–' : formatAdenosineHours(hours)}
        </Text>
      </View>
      <Text
        style={[styles.detail, tone === 'craving' && { color }]}
        numberOfLines={1}
      >
        {detail}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: 6,
    gap: 2,
  },
  pressed: {
    opacity: 0.7,
  },
  main: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  emoji: {
    fontSize: 16,
    width: 22,
    textAlign: 'center',
  },
  label: {
    color: Colors.text.primary,
    fontSize: 14,
    fontWeight: '600',
    width: 92,
  },
  trackWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  track: {
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.bg.input,
    overflow: 'hidden',
  },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 5,
  },
  tick: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  chip: {
    position: 'absolute',
    right: -2,
    top: -4,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: Colors.bg.card,
    backgroundColor: Colors.typeBtn.undesirable,
    justifyContent: 'center',
  },
  chipText: {
    color: Colors.typeText.undesirable,
    fontSize: 10,
    fontWeight: '800',
  },
  value: {
    minWidth: 40,
    flexShrink: 0,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '700',
  },
  detail: {
    color: Colors.text.faint,
    fontSize: 11,
    marginLeft: 30,
  },
});
