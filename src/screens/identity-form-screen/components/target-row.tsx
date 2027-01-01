import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useSettingsStore } from '../../../store/settings-store';
import type { IdentityVoter } from '../../../types/identity';
import { Colors } from '../../../utils/colors';
import {
  findTarget,
  formatTargetGoal,
  getTargetName,
  getTargetVotes,
  hasGoal,
} from '../../../utils/identity-target-utils';
import { formatVotes } from '../../../utils/identity-utils';
import { VoterCard } from './voter-card';

interface Props {
  voter: IdentityVoter;
  onRemove: () => void;
}

/** A daily target, like Protein, that votes on every day it is reached. */
export function TargetRow({ voter, onRemove }: Props) {
  const behaviors = useBehaviorStore(state => state.behaviors);
  const categories = useBehaviorStore(state => state.categories);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const found = findTarget(voter, categories);
  const name = found ? getTargetName(found.field) : 'Deleted target';
  const votes = getTargetVotes(voter, behaviors, categories, dayCutoffHour).length;
  return (
    <VoterCard
      icon={found?.category.emoji}
      fallback="🎯"
      name={name}
      detail={formatVotes(votes)}
      onRemove={onRemove}
    >
      <View style={styles.rule}>
        <Ionicons
          name="flag-outline"
          size={18}
          color={Colors.text.light}
        />
        <Text style={styles.ruleText}>
          {found && hasGoal(found.field)
            ? `Each day that reaches ${formatTargetGoal(found.field)}`
            : 'It has no daily goal now, so it gives no votes'}
        </Text>
      </View>
    </VoterCard>
  );
}

const styles = StyleSheet.create({
  rule: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4, paddingBottom: 4 },
  ruleText: { flex: 1, color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
});
