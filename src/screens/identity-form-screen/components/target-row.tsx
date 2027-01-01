import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { IconTile } from '../../../components/icon-tile';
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
    <View style={styles.row}>
      <View style={styles.top}>
        <IconTile
          value={found?.category.emoji ?? ''}
          fallback="🎯"
          size={38}
          radius={11}
          emojiSize={21}
        />
        <View style={styles.texts}>
          <Text
            style={styles.name}
            numberOfLines={1}
          >
            {name}
          </Text>
          <Text style={styles.votes}>{formatVotes(votes)}</Text>
        </View>
        <Button
          variant="icon"
          onPress={onRemove}
          accessibilityLabel={`Remove ${name}`}
        >
          <Ionicons
            name="close"
            size={22}
            color={Colors.text.light}
          />
        </Button>
      </View>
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
    </View>
  );
}

const styles = StyleSheet.create({
  row: { backgroundColor: Colors.bg.card, borderRadius: 16, padding: 12, gap: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  texts: { flex: 1, minWidth: 0 },
  name: { color: Colors.text.primary, fontSize: 16, fontWeight: '600' },
  votes: { color: Colors.text.light, fontSize: 13 },
  rule: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4, paddingBottom: 4 },
  ruleText: { flex: 1, color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
});
