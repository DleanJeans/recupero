import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet } from 'react-native';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { useSprintScores } from '../../../hooks/use-sprint-scores';
import type { BehaviorEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { confirmTurnOffTwoMinute } from '../../../utils/sprint-turn-off';

interface Props {
  behavior: BehaviorEntry;
  /** A timer of this behaviour is already on the clock: the button opens it. */
  hasTimer: boolean;
  /** In the side panel, where it takes the panel's width. */
  inline?: boolean;
  onPress: () => void;
}

/** Full-width "2-min timer · best 32" above the Log row. Long press offers to turn it off for this behaviour. */
export function SprintStartButton({ behavior, hasTimer, inline, onPress }: Props) {
  const { scores } = useSprintScores(behavior);
  // The side panel is narrow on a phone in landscape
  const title = inline ? '2 min' : '2-min timer';
  const label = hasTimer ? 'Open timer' : `${title}${scores.best != null ? ` · best ${scores.best}` : ''}`;
  return (
    <Button
      variant="primary"
      style={[styles.button, !inline && styles.floating]}
      onPress={onPress}
      onLongPress={() => confirmTurnOffTwoMinute(behavior)}
      accessibilityHint="Long press to turn it off for this behavior"
      accessibilityLabel={label}
    >
      <Ionicons
        name="stopwatch-outline"
        size={18}
        color={Colors.bg.black}
      />
      <Text
        style={styles.label}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Button>
  );
}

const styles = StyleSheet.create({
  button: {
    flexBasis: '100%',
    height: 48,
    paddingVertical: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    backgroundColor: Colors.energy,
  },
  // The floating row shrinks to its buttons on wide portrait windows
  floating: { minWidth: 240 },
  label: { color: Colors.bg.black, fontSize: 16, fontWeight: '700' },
});
