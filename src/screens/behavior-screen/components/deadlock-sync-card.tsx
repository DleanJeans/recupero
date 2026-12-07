import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { useDeadlockStore } from '../../../store/deadlock-store';
import { Colors } from '../../../utils/colors';
import { syncDeadlock } from '../../../utils/deadlock-sync';
import { formatTime } from '../../../utils/time-utils';

interface DeadlockSyncCardProps {
  behaviorId: string;
}

/** On the page of the behaviour Deadlock matches are logged to: last sync, how many matches it found and a Sync now button. */
export function DeadlockSyncCard({ behaviorId }: DeadlockSyncCardProps) {
  const linked = useDeadlockStore(state => state.accountId != null && state.behaviorId === behaviorId);
  const syncing = useDeadlockStore(state => state.syncing);
  const lastSyncAt = useDeadlockStore(state => state.lastSyncAt);
  const lastError = useDeadlockStore(state => state.lastError);
  const lastMatches = useDeadlockStore(state => state.lastMatches);
  if (!linked) return null;

  const added = lastMatches.filter(match => match.status === 'new').length;
  const summary = lastSyncAt
    ? `Synced ${formatTime(lastSyncAt)} · ${lastMatches.length} matches${added > 0 ? ` · ${added} new` : ''}`
    : 'Not synced yet';

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Ionicons
          name="game-controller-outline"
          size={20}
          color={Colors.type.desirable}
        />
        <View style={styles.text}>
          <Text style={styles.title}>Deadlock sync</Text>
          <Text
            style={styles.detail}
            numberOfLines={1}
          >
            {summary}
          </Text>
        </View>
        <Pressable
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          onPress={() => syncDeadlock({ force: true })}
          disabled={syncing}
          accessibilityRole="button"
          accessibilityLabel="Sync Deadlock matches now"
        >
          {syncing ? (
            <ActivityIndicator
              size="small"
              color={Colors.text.muted}
            />
          ) : (
            <Text
              style={styles.buttonLabel}
              numberOfLines={1}
            >
              Sync now
            </Text>
          )}
        </Pressable>
      </View>
      {lastError ? <Text style={styles.error}>{lastError}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: Colors.bg.card,
    gap: 8,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  text: { flex: 1, gap: 2 },
  title: { color: Colors.text.primary, fontSize: 14, fontWeight: '700' },
  detail: { color: Colors.text.faint, fontSize: 12 },
  button: {
    minWidth: 84,
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: Colors.bg.input,
  },
  buttonLabel: { color: Colors.type.desirable, fontSize: 13, fontWeight: '700', flexShrink: 0 },
  pressed: { opacity: 0.72 },
  error: { color: Colors.status.dangerLight, fontSize: 12, lineHeight: 17 },
});
