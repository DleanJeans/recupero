import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { Text, TextInput } from '../../../components/text';
import { useSprintScores } from '../../../hooks/use-sprint-scores';
import type { BehaviorEntry } from '../../../types/behavior';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { sanitizeDecimalInput } from '../../../utils/metadata-calculation-utils';
import { getInitialSprintCount, stepSprintCount } from '../../../utils/sprint-utils';
import { getTimerXp } from '../../../utils/xp-utils';

interface Props {
  behavior: BehaviorEntry;
  startTimestamp: number;
  stopTimestamp: number;
  /** Ran the whole 2 minutes, so the score counts for best. */
  full: boolean;
  onLog: (count: string) => void;
}

const QUICK_STEP = 5;

/** "How many reps?": a big stepper (tap the number to type), last and best shortcuts, and the Log button. */
export function SprintScoreEntry({ behavior, startTimestamp, stopTimestamp, full, onLog }: Props) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { countField, scores } = useSprintScores(behavior);
  const [count, setCount] = useState(() => getInitialSprintCount(behavior.logs, countField?.key, scores.last));
  const name = countField?.label.toLowerCase() ?? '';
  const value = Number(count) || 0;
  const xp = behavior.xpEnabled ? getTimerXp(stopTimestamp - startTimestamp, behavior, startTimestamp) : undefined;
  const log = useCallback(() => onLog(count), [onLog, count]);

  // Web: Enter logs, and the arrows change the score
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent) => {
      // Enter on a focused button presses that button
      if (event.key === 'Enter' && (event.target as HTMLElement)?.getAttribute('role') === 'button') return;
      if (event.key === 'Enter') log();
      else if (event.key === 'ArrowUp') setCount(current => stepSprintCount(current, 1));
      else if (event.key === 'ArrowDown') setCount(current => stepSprintCount(current, -1));
      else return;
      event.preventDefault();
      event.stopPropagation();
    };
    // Capture phase: the web TextInput doesn't let key presses bubble up
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [log]);

  const addField = () =>
    navigation.navigate('BehaviorForm', {
      behaviorId: behavior.id,
    });

  const quick = (label: string, next: string) => (
    <Pressable
      style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
      onPress={() => setCount(next)}
      accessibilityRole="button"
    >
      <Text
        style={styles.chipText}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );

  const stepButton = (direction: 1 | -1) => (
    <Button
      variant="icon"
      style={styles.step}
      onPress={() => setCount(current => stepSprintCount(current, direction))}
      accessibilityLabel={`${direction > 0 ? 'More' : 'Fewer'} ${name}`}
    >
      <Ionicons
        name={direction > 0 ? 'add' : 'remove'}
        size={30}
        color={Colors.text.primary}
      />
    </Button>
  );

  return (
    <View style={styles.card}>
      {countField ? (
        <>
          <Text style={styles.question}>
            {/\breps?\b/i.test(countField.label) ? 'How many reps?' : countField.label}
          </Text>
          <View style={styles.stepper}>
            {stepButton(-1)}
            <TextInput
              style={styles.input}
              value={count}
              onChangeText={text => setCount(sanitizeDecimalInput(text))}
              keyboardType="decimal-pad"
              returnKeyType="done"
              selectTextOnFocus
              autoFocus={Platform.OS === 'web'}
              maxLength={6}
              accessibilityLabel={countField.label}
            />
            {stepButton(1)}
          </View>
          <View style={styles.chips}>
            {scores.last != null && quick(`Last ${scores.last}`, String(scores.last))}
            {scores.best != null && quick(`Best ${scores.best}`, String(scores.best))}
            {quick(`+${QUICK_STEP}`, String(value + QUICK_STEP))}
          </View>
          {full && scores.best != null && value > scores.best && (
            <Text style={styles.best}>New best, +{Number((value - scores.best).toFixed(2))}</Text>
          )}
        </>
      ) : (
        <Button
          variant="ghost"
          onPress={addField}
        >
          <Text style={styles.link}>Add a Reps field to track your score</Text>
        </Button>
      )}
      <Button
        variant="primary"
        onPress={log}
        style={styles.log}
      >
        {`Log${countField && count !== '' ? ` ${count} ${name}` : ''}${xp ? ` · +${xp} XP` : ''}`}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.bg.card, borderRadius: 14, paddingVertical: 16, paddingHorizontal: 12, gap: 14 },
  question: { color: Colors.text.muted, fontSize: 13, textAlign: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  step: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: Colors.bg.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    width: 160,
    padding: 0,
    textAlign: 'center',
    color: Colors.text.primary,
    fontSize: 64,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  chip: {
    backgroundColor: Colors.bg.input,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  chipText: { color: Colors.text.light, fontSize: 14, fontWeight: '600' },
  pressed: { opacity: 0.7 },
  best: { color: Colors.energy, fontWeight: '800', textAlign: 'center' },
  link: { color: '#8cc8ff', fontSize: 14, textAlign: 'center' },
  log: { minHeight: 52, borderRadius: 14, justifyContent: 'center', paddingVertical: 0 },
});
