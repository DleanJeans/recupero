import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useIdentityVotes } from '../../../hooks/use-identity-votes';
import { useSettingsStore } from '../../../store/settings-store';
import { Colors } from '../../../utils/colors';
import { countVotesOnDay, formatVotes } from '../../../utils/identity-utils';

/** Votes for every identity on a day, beside the Today and Yesterday headers. Nothing until there is an identity. */
export function SectionVotes({ dateStr }: { dateStr: string }) {
  const identities = useIdentityVotes();
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  if (identities.length === 0) return null;
  const count = identities.reduce((sum, { votes }) => sum + countVotesOnDay(votes, dateStr, dayCutoffHour), 0);
  return (
    <View style={styles.badge}>
      <Ionicons
        name="finger-print"
        size={12}
        color={Colors.star.filled}
      />
      <Text
        style={styles.text}
        numberOfLines={1}
      >
        {formatVotes(count)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.bg.input,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  text: { color: Colors.text.primary, fontSize: 11, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
