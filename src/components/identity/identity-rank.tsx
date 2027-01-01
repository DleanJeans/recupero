import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../../utils/colors';
import type { VoteProgress } from '../../utils/identity-utils';
import { RankPill } from '../rank-pill';
import { Text } from '../text';

interface Props extends Pick<VoteProgress, 'level'> {
  /** What stands beside the rank. */
  label: string;
}

/** "D 12/20": an identity's rank and how far it is to the next, or "SS 86%" over a period. */
export function IdentityRank({ level, label }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.pill}>
        <RankPill
          level={level}
          size="md"
        />
      </View>
      <Text
        style={styles.count}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 0 },
  // The pill's tint is see-through, and it can sit on a bar of any colour
  pill: { backgroundColor: '#141414', borderRadius: 6 },
  count: { color: Colors.text.white, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
