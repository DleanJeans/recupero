import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useDeadlockStore } from '../../../store/deadlock-store';
import type { DeadlockMatchDetails } from '../../../types/deadlock';
import { Colors } from '../../../utils/colors';
import {
  DEADLOCK_LOSS_COLOR,
  DEADLOCK_MODE_LABEL,
  DEADLOCK_WIN_COLOR,
  formatKda,
  getHeroName,
} from '../../../utils/deadlock-utils';

interface DeadlockMatchLineProps {
  details: DeadlockMatchDetails;
}

/** "Victory · Street Brawl · Paige · 5/2/9" on a log made from a Deadlock match. */
export function DeadlockMatchLine({ details }: DeadlockMatchLineProps) {
  const heroName = useDeadlockStore(state => getHeroName(state.heroNames, details.heroId));
  return (
    <View style={styles.row}>
      {details.won != null ? (
        <Text
          style={[styles.result, details.won ? styles.win : styles.loss]}
          numberOfLines={1}
        >
          {details.won ? 'Victory' : 'Defeat'}
        </Text>
      ) : null}
      <Text
        style={styles.text}
        numberOfLines={1}
      >
        {`${DEADLOCK_MODE_LABEL[details.mode]} · ${heroName} · ${formatKda(details)}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  result: { fontSize: 13, fontWeight: '700', flexShrink: 0 },
  win: { color: DEADLOCK_WIN_COLOR },
  loss: { color: DEADLOCK_LOSS_COLOR },
  text: { color: Colors.text.secondary, fontSize: 13, flexShrink: 1 },
});
