import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useHealthBarsStore } from '../../../store/health-bars-store';
import { useNeedsStore } from '../../../store/needs-store';
import type { NeedHealthTarget } from '../../../types/health-bar';
import { Colors } from '../../../utils/colors';
import { getNeedHealthTarget, getNextHealthTarget } from '../../../utils/health-bar-utils';
import { NEED_IDS, NEED_INFO } from '../../../utils/need-utils';

const TARGETS: Record<NeedHealthTarget, { label: string; color: string; bg: string }> = {
  mind: { label: 'Mind', color: '#d8b4fe', bg: '#3b2356' },
  body: { label: 'Body', color: '#fda4af', bg: '#4c1d2b' },
  both: { label: 'Both', color: '#fde68a', bg: '#3f3212' },
  off: { label: 'Off', color: Colors.text.muted, bg: Colors.bg.darker },
};

/** Every need that is on, with a pill that moves it between Mind, Body, both and off. */
export function NeedTargetGrid() {
  const needTargets = useHealthBarsStore(state => state.needTargets);
  const setNeedTarget = useHealthBarsStore(state => state.setNeedTarget);
  const configs = useNeedsStore(state => state.needs);
  return (
    <View style={styles.card}>
      {NEED_IDS.filter(id => configs[id]?.enabled).map(id => {
        const target = getNeedHealthTarget(needTargets, id);
        const { label, color, bg } = TARGETS[target];
        const info = NEED_INFO[id];
        return (
          <Pressable
            key={id}
            style={({ pressed }) => [styles.cell, pressed && styles.pressed]}
            onPress={() => setNeedTarget(id, getNextHealthTarget(target))}
            accessibilityRole="button"
            accessibilityLabel={`${info.label} hits ${label}, tap to change`}
          >
            <Text style={styles.emoji}>{info.emoji}</Text>
            <Text
              style={styles.name}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {info.label}
            </Text>
            <View style={[styles.pill, { backgroundColor: bg }]}>
              <Text
                style={[styles.pillText, { color }]}
                numberOfLines={1}
              >
                {label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 14,
    backgroundColor: Colors.bg.input,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  cell: { width: '46%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8 },
  pressed: { opacity: 0.7 },
  emoji: { fontSize: 15 },
  name: { flex: 1, color: Colors.text.secondary, fontSize: 13 },
  pill: {
    flexShrink: 0,
    minWidth: 48,
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  pillText: { fontSize: 12, fontWeight: '700' },
});
