import React from 'react';
import { StyleSheet, View } from 'react-native';
import { EditableIconTile } from '../../../components/editable-icon-tile';
import { IdentityRank } from '../../../components/identity/identity-rank';
import { IdentityTrack } from '../../../components/identity/identity-track';
import { Text } from '../../../components/text';
import { useIdentitiesStore } from '../../../store/identities-store';
import type { Identity } from '../../../types/identity';
import { Colors } from '../../../utils/colors';
import type { PeriodStrength } from '../../../utils/identity-period-utils';
import { formatTodayVotes, formatVotes, type IdentityStats, splitIdentityText } from '../../../utils/identity-utils';

interface Props {
  identity: Identity;
  stats: IdentityStats;
  /** Set to show a week, month or year in place of all time. */
  strength: PeriodStrength | null;
}

/** The top of an identity's own screen: its icon (tap to change), sentence and bar. */
export function IdentityHero({ identity, stats, strength }: Props) {
  const updateIdentity = useIdentitiesStore(state => state.updateIdentity);
  const { prefix, rest } = splitIdentityText(identity.text);
  return (
    <View style={styles.hero}>
      <EditableIconTile
        value={identity.icon}
        size={84}
        radius={24}
        emojiSize={48}
        nameHint={rest}
        onChange={icon => updateIdentity(identity.id, { icon })}
      />
      <Text style={styles.prefix}>{prefix}</Text>
      <Text style={styles.text}>{rest}</Text>
      <View style={styles.bar}>
        <IdentityTrack
          color={identity.color}
          stats={stats}
          share={strength ? strength.percent / 100 : undefined}
        />
        <View style={styles.numbers}>
          <IdentityRank
            level={strength?.level ?? stats.level}
            label={strength ? `${strength.percent}%` : `${stats.at}/${stats.of}`}
          />
          <Text
            style={styles.today}
            numberOfLines={1}
          >
            {strength
              ? `${strength.days}/${strength.of} days · ${formatVotes(strength.votes.length)}`
              : formatTodayVotes(stats.today)}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingBottom: 16 },
  prefix: { color: Colors.text.light, fontSize: 14, marginTop: 12 },
  text: { color: Colors.text.primary, fontSize: 22, lineHeight: 28, fontWeight: '700', textAlign: 'center' },
  bar: { alignSelf: 'stretch', gap: 8, marginTop: 14 },
  numbers: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  today: { color: Colors.text.light, fontSize: 14, flexShrink: 1 },
});
