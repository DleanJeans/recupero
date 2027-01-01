import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useBehaviorIdentities } from '../../hooks/use-behavior-identities';
import { useSettingsStore } from '../../store/settings-store';
import type { BehaviorEntry } from '../../types/behavior';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { countVotingLogs, formatBehaviorVotes } from '../../utils/identity-utils';
import { getStarLogCountSummary } from '../../utils/star-utils';
import { Text } from '../text';
import { IdentityIcons } from './identity-icons';

interface Props {
  behavior: BehaviorEntry;
  todayStr: string;
}

/** On a behaviour's screen: the identities its logs vote for with its target or today's votes. Opens the identity. */
export function BehaviorVotesChip({ behavior, todayStr }: Props) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const identities = useBehaviorIdentities(behavior.id);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const label = useMemo(() => {
    const target = getStarLogCountSummary(behavior, todayStr, todayStr, dayCutoffHour);
    if (target || identities.length === 0) return target;
    return formatBehaviorVotes(identities, behavior.id, countVotingLogs(behavior, todayStr, dayCutoffHour));
  }, [behavior, identities, todayStr, dayCutoffHour]);
  if (!label) return null;

  const open = () => {
    if (identities.length === 1) navigation.navigate('IdentityVotes', { identityId: identities[0].id });
    else navigation.navigate('Identity');
  };
  return (
    <Pressable
      style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
      onPress={open}
      disabled={identities.length === 0}
      accessibilityRole={identities.length > 0 ? 'button' : undefined}
      accessibilityHint={identities.length > 0 ? 'Opens the identity it votes for' : undefined}
    >
      {identities.length > 0 ? (
        <IdentityIcons
          identities={identities}
          size={13}
        />
      ) : (
        <Ionicons
          name="flag"
          size={12}
          color={Colors.text.muted}
        />
      )}
      <Text
        style={[styles.text, identities.length > 0 && { color: identities[0].color }]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 9,
    backgroundColor: Colors.bg.input,
  },
  pressed: { opacity: 0.7 },
  text: { color: Colors.text.light, fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
