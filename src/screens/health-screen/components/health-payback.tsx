import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CueSectionLabel } from '../../../components/cues/cue-section-label';
import { Text } from '../../../components/text';
import type { HealthBarRates, HealthState } from '../../../types/health-bar';
import { Colors } from '../../../utils/colors';
import { formatHp, getPaybackChoices } from '../../../utils/health-text-utils';
import { formatDuration } from '../../../utils/time-utils';

interface HealthPaybackProps {
  pending: NonNullable<HealthState['pending']>;
  targetSleepHours: number;
  rates: HealthBarRates;
}

/** What tonight's sleep pays back for the workouts since the last one. */
export function HealthPayback({ pending, targetSleepHours, rates }: HealthPaybackProps) {
  const name = pending.count > 1 ? `${pending.name} +${pending.count - 1}` : pending.name;
  return (
    <>
      <CueSectionLabel numberOfLines={1}>{`Next sleep pays back ${name}`}</CueSectionLabel>
      <View style={styles.card}>
        <Text style={styles.note}>
          {`${formatDuration(Math.round(pending.minutes) * 60_000)} of training cost ${Math.round(pending.cost)}. How long you sleep decides how much comes back. Naps don't count.`}
        </Text>
        <View style={styles.choices}>
          {getPaybackChoices(pending.cost, targetSleepHours, rates).map(choice => (
            <View
              key={choice.label}
              style={styles.choice}
            >
              <Text
                style={styles.label}
                numberOfLines={1}
              >
                {choice.label}
              </Text>
              <Text
                style={[styles.hp, !choice.full && styles.partial]}
                numberOfLines={1}
              >
                {formatHp(choice.hp)}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bg.input,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    padding: 12,
    gap: 10,
  },
  note: { color: Colors.text.muted, fontSize: 13, lineHeight: 18 },
  choices: { flexDirection: 'row', gap: 8 },
  choice: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    borderRadius: 8,
    backgroundColor: Colors.bg.darker,
    paddingVertical: 8,
  },
  label: { color: Colors.text.muted, fontSize: 12 },
  hp: { color: Colors.type.desirable, fontSize: 16, fontWeight: '700' },
  partial: { color: Colors.type.neutral },
});
