import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Identity } from '../../types/identity';
import { Colors } from '../../utils/colors';
import { getIdentityTones } from '../../utils/identity-color-utils';
import type { PeriodStrength } from '../../utils/identity-period-utils';
import { formatTodayVotes, getVoteBar, type IdentityStats, splitIdentityText } from '../../utils/identity-utils';
import { getRankAccessibilityLabel } from '../../utils/rank-utils';
import { IconTile } from '../icon-tile';
import { Text } from '../text';
import { IdentityRank } from './identity-rank';

interface Props {
  identity: Pick<Identity, 'icon' | 'text' | 'color'>;
  stats: IdentityStats;
  /** Set to show a week, month or year in place of all time. */
  strength?: PeriodStrength | null;
  /** Left out on a preview that opens nothing. */
  onPress?: () => void;
}

/** One identity as a full-width card that is itself the bar. */
export function IdentityCard({ identity, stats, strength, onPress }: Props) {
  const { prefix, rest } = splitIdentityText(identity.text);
  const tones = getIdentityTones(identity.color);
  const { fill, today } = strength ? { fill: strength.percent / 100, today: 0 } : getVoteBar(stats);
  const level = strength?.level ?? stats.level;
  const progress = strength
    ? `${strength.days} of ${strength.of} days with a vote`
    : `${stats.at} of ${stats.of} votes`;
  return (
    <Pressable
      style={({ pressed }) => [styles.card, { backgroundColor: tones.empty }, pressed && styles.pressed]}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${prefix} ${rest}. ${getRankAccessibilityLabel(level)}, ${progress}`}
    >
      <View style={[styles.fill, { width: `${fill * 100}%`, backgroundColor: tones.fill }]} />
      <View
        style={[
          styles.fill,
          { left: `${(fill - today) * 100}%`, width: `${today * 100}%`, backgroundColor: tones.today },
        ]}
      />
      <View style={styles.main}>
        <IconTile
          value={identity.icon}
          size={54}
          radius={15}
          emojiSize={30}
          style={styles.icon}
        />
        <View style={styles.texts}>
          <Text style={styles.prefix}>{prefix}</Text>
          <Text style={styles.text}>{rest || '…'}</Text>
        </View>
      </View>
      <View style={styles.foot}>
        <Text
          style={styles.today}
          numberOfLines={1}
        >
          {strength ? `${strength.days}/${strength.of} days` : formatTodayVotes(stats.today)}
        </Text>
        <IdentityRank
          level={level}
          label={strength ? `${strength.percent}%` : `${stats.at}/${stats.of}`}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, overflow: 'hidden', minHeight: 112, justifyContent: 'space-between' },
  pressed: { opacity: 0.8 },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  main: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingTop: 15,
    paddingHorizontal: 16,
    paddingBottom: 9,
  },
  icon: { backgroundColor: 'rgba(255,255,255,0.08)' },
  texts: { flex: 1, minWidth: 0 },
  prefix: { color: 'rgba(255,255,255,0.77)', fontSize: 13, lineHeight: 17 },
  text: { color: Colors.text.primary, fontSize: 19, lineHeight: 23, fontWeight: '700' },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  today: { color: Colors.text.white, fontSize: 14, fontWeight: '500', flexShrink: 1 },
});
