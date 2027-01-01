import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { IconTile } from '../../../components/icon-tile';
import { RankPill } from '../../../components/rank-pill';
import { Text } from '../../../components/text';
import type { Identity } from '../../../types/identity';
import { Colors } from '../../../utils/colors';
import { getIdentityTones } from '../../../utils/identity-color-utils';
import type { PeriodStrength } from '../../../utils/identity-period-utils';
import { getVoteBar, type IdentityStats, splitIdentityText } from '../../../utils/identity-utils';
import { getRankAccessibilityLabel } from '../../../utils/rank-utils';
import { StrengthStrip } from './strength-strip';

/** The tube's width leaves the icon 9 from its sides, like in a round socket at the bottom. */
const TUBE_WIDTH = 64;
const ICON_SIZE = 46;

interface Props {
  identity: Identity;
  stats: IdentityStats;
  /** Set to show a week, month or year in place of all time. */
  strength?: PeriodStrength | null;
  width: number;
  /** Height of the tube itself, without the text under it. */
  height: number;
  onPress: () => void;
}

/** One identity as an upright tube that fills from the bottom. */
export function IdentityTube({ identity, stats, strength, width, height, onPress }: Props) {
  const tones = getIdentityTones(identity.color);
  const { fill, today } = strength ? { fill: strength.percent / 100, today: 0 } : getVoteBar(stats);
  const level = strength?.level ?? stats.level;
  const progress = strength
    ? `${strength.days} of ${strength.of} days with a vote`
    : `${stats.at} of ${stats.of} votes, ${stats.today} today`;
  const { prefix, rest } = splitIdentityText(identity.text);
  return (
    <Pressable
      style={({ pressed }) => [styles.column, { width }, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${prefix} ${rest}. ${getRankAccessibilityLabel(level)}, ${progress}`}
    >
      <View style={[styles.tube, { height, backgroundColor: tones.empty }]}>
        <View style={[styles.fill, { height: `${fill * 100}%`, backgroundColor: tones.fill }]} />
        <View
          style={[
            styles.fill,
            { bottom: `${(fill - today) * 100}%`, height: `${today * 100}%`, backgroundColor: tones.today },
          ]}
        />
        <IconTile
          value={identity.icon}
          size={ICON_SIZE}
          radius={ICON_SIZE / 2}
          emojiSize={26}
          style={styles.icon}
        />
      </View>
      <RankPill
        level={level}
        size="lg"
        style={styles.pill}
      />
      {strength && (
        <Text
          style={styles.percent}
          numberOfLines={1}
        >
          {strength.percent}%
        </Text>
      )}
      <Text
        style={styles.count}
        numberOfLines={1}
      >
        {strength ? `${strength.days}/${strength.of} days` : `${stats.at}/${stats.of}`}
      </Text>
      <Text style={styles.text}>{rest}</Text>
      {strength && (
        <StrengthStrip
          bars={strength.bars}
          color={identity.color}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  column: { alignItems: 'center' },
  pressed: { opacity: 0.75 },
  tube: { width: TUBE_WIDTH, borderRadius: TUBE_WIDTH / 2, overflow: 'hidden', marginBottom: 10 },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  icon: {
    position: 'absolute',
    left: (TUBE_WIDTH - ICON_SIZE) / 2,
    bottom: 10,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  pill: { alignSelf: 'center', marginBottom: 4 },
  percent: { color: Colors.text.primary, fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  count: { color: Colors.text.secondary, fontSize: 13, fontVariant: ['tabular-nums'] },
  text: {
    color: Colors.text.primary,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 4,
  },
});
