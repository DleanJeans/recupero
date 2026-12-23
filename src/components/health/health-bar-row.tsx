import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { HealthBarId } from '../../types/health-bar';
import { Colors } from '../../utils/colors';
import { getHealthTone, HEALTH_BAR_INFO, MAX_HEALTH } from '../../utils/health-bar-utils';
import { Text } from '../text';
import { HEALTH_TONE_COLORS } from './health-colors';

const NOTCHES = [10, 20, 30, 40, 50, 60, 70, 80, 90];

interface HealthBarRowProps {
  bar: HealthBarId;
  /** Undefined while it is still being worked out. */
  hp?: number;
  /** HP lost over the last hour, drawn as an amber trail. */
  lost?: number;
  line: string;
  hurting?: boolean;
  onPress: () => void;
}

/** Mind or Body: a thick bar with a notch every 100 HP, and what moves it right now. */
export function HealthBarRow({ bar, hp, lost = 0, line, hurting, onPress }: HealthBarRowProps) {
  const { emoji, label } = HEALTH_BAR_INFO[bar];
  const color = hp == null ? Colors.text.faint : HEALTH_TONE_COLORS[getHealthTone(hp)];
  const pct = ((hp ?? 0) / MAX_HEALTH) * 100;
  const lostPct = Math.min(100 - pct, (lost / MAX_HEALTH) * 100);
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label} health ${hp == null ? 'unknown' : `${Math.round(hp)} of ${MAX_HEALTH}`}`}
    >
      <View style={styles.main}>
        <Text style={styles.emoji}>{emoji}</Text>
        <Text
          style={styles.label}
          numberOfLines={1}
        >
          {label}
        </Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${pct}%`, backgroundColor: color }]} />
          {lostPct >= 0.5 && <View style={[styles.lost, { left: `${pct}%`, width: `${lostPct}%` }]} />}
          {NOTCHES.map(notch => (
            <View
              key={notch}
              style={[styles.notch, { left: `${notch}%` }]}
            />
          ))}
        </View>
        <Text
          style={[styles.value, { color }]}
          numberOfLines={1}
        >
          {hp == null ? '–' : Math.round(hp)}
          <Text style={styles.max}>{` /${MAX_HEALTH}`}</Text>
        </Text>
      </View>
      <Text
        style={[styles.detail, hurting && styles.hurting]}
        numberOfLines={1}
      >
        {line}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: 6, gap: 3 },
  pressed: { opacity: 0.7 },
  main: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  emoji: { fontSize: 16, width: 22, textAlign: 'center' },
  label: { width: 44, color: Colors.text.primary, fontSize: 14, fontWeight: '700' },
  track: { flex: 1, height: 16, borderRadius: 4, backgroundColor: Colors.bg.input, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  lost: { position: 'absolute', top: 0, bottom: 0, backgroundColor: '#b45309' },
  notch: { position: 'absolute', top: 0, bottom: 0, width: 1.5, backgroundColor: 'rgba(0,0,0,0.45)' },
  value: { minWidth: 72, flexShrink: 0, textAlign: 'right', fontSize: 14, fontWeight: '700' },
  max: { color: Colors.text.faint, fontSize: 11, fontWeight: '400' },
  detail: { color: Colors.text.muted, fontSize: 11.5, marginLeft: 30 },
  hurting: { color: Colors.type.undesirable },
});
