import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { IconTile } from '../../../components/icon-tile';
import { Text } from '../../../components/text';
import type { BehaviorEntry } from '../../../types/behavior';
import type { IdentityVote } from '../../../types/identity';
import { Colors } from '../../../utils/colors';
import { formatTime } from '../../../utils/time-utils';

interface Props {
  vote: IdentityVote;
  /** Votes the behaviour gave that day. More than one shows as ×4 in place of the time. */
  times: number;
  icon: BehaviorEntry['icon'];
  name: string;
  first: boolean;
  last: boolean;
  onPress: (vote: IdentityVote, times: number) => void;
}

/** One vote: the log that gave it and when. */
export const VoteRow = React.memo(function VoteRow({ vote, times, icon, name, first, last, onPress }: Props) {
  const label = vote.urge ? `Resisted ${name}` : name;
  const when = times > 1 ? `×${times}` : formatTime(vote.timestamp);
  return (
    <Pressable
      style={({ pressed }) => [styles.row, first && styles.first, last && styles.last, pressed && styles.pressed]}
      onPress={() => onPress(vote, times)}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${times > 1 ? `${times} votes` : when}`}
      accessibilityHint={
        vote.urge
          ? 'Opens Cravings'
          : times > 1
            ? 'Opens its logs'
            : vote.reachedBy
              ? 'Opens the log that reached it'
              : 'Opens this log'
      }
    >
      <IconTile
        value={icon}
        fallback="⏱️"
        size={34}
        radius={10}
        emojiSize={19}
      />
      <Text
        style={styles.name}
        numberOfLines={1}
      >
        {label}
      </Text>
      <Text
        style={styles.time}
        numberOfLines={1}
      >
        {when}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 54,
    paddingHorizontal: 12,
    backgroundColor: Colors.bg.card,
  },
  first: { borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  last: { borderBottomLeftRadius: 16, borderBottomRightRadius: 16 },
  pressed: { backgroundColor: Colors.bg.input },
  name: { flex: 1, minWidth: 0, color: Colors.text.primary, fontSize: 16, fontWeight: '600' },
  time: { color: Colors.text.light, fontSize: 14, flexShrink: 0, minWidth: 62, textAlign: 'right' },
});
