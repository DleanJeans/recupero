import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import type { DeadlockMatchStatus, SyncedDeadlockMatch } from '../../../types/deadlock';
import { Colors } from '../../../utils/colors';
import { formatCompactDate, formatDuration, formatTime } from '../../../utils/time-utils';
import { DeadlockMatchLine } from '../../behavior-screen/components/deadlock-match-line';

const STATUS_LABEL: Record<DeadlockMatchStatus, string> = {
  new: 'Logged now',
  logged: 'Logged',
  skipped: 'Not logged',
};

interface DeadlockMatchRowProps {
  match: SyncedDeadlockMatch;
}

/** One match the last Deadlock sync found: when it started, how long it ran and whether it got a log. */
export function DeadlockMatchRow({ match }: DeadlockMatchRowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.top}>
        <Text
          style={styles.when}
          numberOfLines={1}
        >
          {`${formatCompactDate(match.start)}, ${formatTime(match.start)} · ${formatDuration(match.end - match.start)}`}
        </Text>
        <Text
          style={[styles.status, match.status === 'new' && styles.statusNew]}
          numberOfLines={1}
        >
          {STATUS_LABEL[match.status]}
        </Text>
      </View>
      <DeadlockMatchLine details={match} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: 2, paddingHorizontal: 14, paddingVertical: 6 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  when: { color: Colors.text.secondary, fontSize: 13, flexShrink: 1 },
  status: { color: Colors.text.faint, fontSize: 12, flexShrink: 0 },
  statusNew: { color: Colors.type.desirable, fontWeight: '600' },
});
