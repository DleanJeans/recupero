import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { useBehaviorStore } from '../../../store/behavior-store';
import type { OtherTracker } from '../../../utils/auto-track-utils';
import { Colors } from '../../../utils/colors';
import { prepareMovedLogs } from '../../../utils/merge-logs-utils';

interface OtherTrackerCardProps {
  other: OtherTracker;
  /** What it counts, e.g. "youtube.com". */
  target: string;
  /** Category of the behavior being edited: log values with no matching field there can't move along. */
  categoryId: string | undefined;
  answer: boolean | undefined;
  onAnswer: (bringIn: boolean) => void;
}

/** Another behavior already counts the picked app or site: offer to bring its logs into this one. */
export function OtherTrackerCard({ other, target, categoryId, answer, onAnswer }: OtherTrackerCardProps) {
  const categories = useBehaviorStore(s => s.categories);
  const { behavior, canBringIn } = other;
  const count = behavior.logs.length;
  const logsText = `${count} ${count === 1 ? 'log' : 'logs'}`;
  const { droppedCount } = prepareMovedLogs(
    behavior.logs,
    categories.find(c => c.id === behavior.categoryId),
    categories.find(c => c.id === categoryId),
  );

  if (!canBringIn) {
    return (
      <View style={styles.card}>
        <Text style={styles.text}>
          “{behavior.name}” also counts {target}, so time there goes to both.
        </Text>
      </View>
    );
  }
  return (
    <View style={styles.card}>
      <Text style={styles.text}>
        {answer === true
          ? `When you save, ${logsText} from “${behavior.name}” move here and it goes to the archive.`
          : answer === false
            ? `“${behavior.name}” stays separate, so time on ${target} goes to both.`
            : `“${behavior.name}” already counts ${target} and has ${logsText}.`}
      </Text>
      {answer !== false && droppedCount > 0 ? (
        <Text style={styles.text}>
          {droppedCount} of them have values this category has no field for, and those values are dropped.
        </Text>
      ) : null}
      <View style={styles.buttons}>
        {answer !== true ? (
          <Button
            size="sm"
            variant={answer == null ? 'primary' : 'secondary'}
            onPress={() => onAnswer(true)}
          >
            Bring them here
          </Button>
        ) : null}
        {answer !== false ? (
          <Button
            size="sm"
            onPress={() => onAnswer(false)}
          >
            Keep separate
          </Button>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#13314f',
  },
  text: {
    color: Colors.text.lightest,
    fontSize: 13,
  },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
