import React from 'react';
import { StyleSheet, View } from 'react-native';
import { RankPill } from '../../../components/rank-pill';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import { getRank, getRankColor, isTopRank } from '../../../utils/rank-utils';
import { formatLevelEta, type TimerLevelProgress } from '../../../utils/timer-utils';

interface TimerLevelCardProps {
  progress: TimerLevelProgress;
  totalXp: number;
}

/** Pure: the behaviour's rank with a bar to the next one (earlier XP dim, this session bright) and the total XP. */
export function TimerLevelCard({ progress, totalXp }: TimerLevelCardProps) {
  const color = getRankColor(progress.level);
  const top = isTopRank(progress.level);
  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Level</Text>
      <View style={styles.row}>
        <RankPill
          level={progress.level}
          size="md"
        />
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${progress.now * 100}%`, backgroundColor: color }]} />
          <View style={[styles.fill, { width: `${progress.before * 100}%`, backgroundColor: `${color}73` }]} />
        </View>
        <Text
          style={[styles.eta, { color: getRankColor(progress.level + 1) }]}
          numberOfLines={1}
        >
          {top ? 'Max rank' : `${getRank(progress.level + 1)} in ${formatLevelEta(progress.minutesToNext)}`}
        </Text>
      </View>
      <Text
        style={styles.total}
        numberOfLines={1}
      >
        Total <Text style={styles.totalValue}>{Math.floor(totalXp).toLocaleString()}</Text> XP
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  heading: {
    color: Colors.text.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { flex: 1, height: 8, borderRadius: 999, backgroundColor: Colors.bg.input, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: 999 },
  eta: { fontSize: 14, fontWeight: '700', flexShrink: 0, minWidth: 64, textAlign: 'right' },
  total: { color: Colors.text.muted, fontSize: 13 },
  totalValue: { color: Colors.text.primary, fontWeight: '700' },
});
