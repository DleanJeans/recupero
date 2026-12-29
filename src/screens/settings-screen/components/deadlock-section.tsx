import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../../../components/text';
import { useCommitOnUnmount } from '../../../hooks/use-commit-on-unmount';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useDeadlockStore } from '../../../store/deadlock-store';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { syncDeadlock } from '../../../utils/deadlock-sync';
import { parseDeadlockAccountId } from '../../../utils/deadlock-utils';
import { formatTime } from '../../../utils/time-utils';
import { BlitzProbeModal } from './blitz-probe-modal';
import { DeadlockBehaviorPickerModal } from './deadlock-behavior-picker-modal';
import { DeadlockMatchRow } from './deadlock-match-row';

const MAX_LISTED_MATCHES = 10;

/** Deadlock auto-logging: the account to watch (paste an id, Steam64 id or tracker link) and the behaviour matches go to. */
export function DeadlockSection() {
  const accountId = useDeadlockStore(state => state.accountId);
  const behaviorId = useDeadlockStore(state => state.behaviorId);
  const syncing = useDeadlockStore(state => state.syncing);
  const lastSyncAt = useDeadlockStore(state => state.lastSyncAt);
  const lastError = useDeadlockStore(state => state.lastError);
  const lastMatches = useDeadlockStore(state => state.lastMatches);
  const setAccountId = useDeadlockStore(state => state.setAccountId);
  const behaviorName = useBehaviorStore(state => state.behaviors.find(b => b.id === behaviorId)?.name);
  const [text, setText] = useState<string>();
  const [invalid, setInvalid] = useState(false);
  const [picking, setPicking] = useState(false);
  const [probing, setProbing] = useState(false);
  const [matchesOpen, setMatchesOpen] = useState(false);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  // Long press on the row opens the linked behaviour's details instead of the picker.
  const openBehavior = () => {
    if (behaviorId) navigation.navigate('BehaviorLog', { behaviorId, initialMode: 'details' });
  };

  const commit = () => {
    if (text == null) return;
    const trimmed = text.trim();
    setText(undefined);
    if (!trimmed) {
      setInvalid(false);
      setAccountId(undefined);
      return;
    }
    const parsed = parseDeadlockAccountId(trimmed);
    setInvalid(parsed == null);
    if (parsed == null) return;
    setAccountId(parsed);
    syncDeadlock({ force: true });
  };
  useCommitOnUnmount(commit);

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>DEADLOCK</Text>
      <View style={styles.card}>
        <View style={styles.connect}>
          <Text style={styles.hint}>
            Logs every Deadlock match and can remind you to work out after one. Paste your account id, Steam id or a
            tracker profile link.
          </Text>
          <TextInput
            style={styles.input}
            value={text ?? accountId ?? ''}
            onChangeText={setText}
            onBlur={commit}
            onSubmitEditing={commit}
            placeholder="Account id or profile link"
            placeholderTextColor={Colors.text.faint}
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Deadlock account id"
          />
          {invalid ? <Text style={styles.error}>That doesn't look like an account id or profile link.</Text> : null}
        </View>
        {accountId ? (
          <>
            <Pressable
              style={({ pressed }) => [styles.row, styles.divider, pressed && styles.pressed]}
              onPress={() => setPicking(true)}
              onLongPress={behaviorName ? openBehavior : undefined}
              accessibilityRole="button"
            >
              <Text style={styles.label}>Matches log to</Text>
              <Text
                style={styles.value}
                numberOfLines={1}
              >
                {behaviorName ?? 'Choose a behavior'} ›
              </Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.row, styles.divider, pressed && styles.pressed]}
              onPress={() => syncDeadlock({ force: true })}
              disabled={syncing}
              accessibilityRole="button"
            >
              <Text style={styles.label}>
                {lastSyncAt ? `Synced ${formatTime(lastSyncAt)} · ${lastMatches.length} matches` : 'Not synced yet'}
              </Text>
              {syncing ? (
                <ActivityIndicator
                  size="small"
                  color={Colors.text.muted}
                />
              ) : (
                <Text style={styles.action}>Sync now</Text>
              )}
            </Pressable>
          </>
        ) : null}
        {accountId ? (
          <Pressable
            style={({ pressed }) => [styles.row, styles.divider, pressed && styles.pressed]}
            onPress={() => setProbing(true)}
            accessibilityRole="button"
          >
            <Text style={styles.label}>Experiment: scrape Blitz</Text>
            <Text style={styles.action}>Open</Text>
          </Pressable>
        ) : null}
        {accountId && lastMatches.length > 0 ? (
          <>
            <Pressable
              style={({ pressed }) => [styles.row, styles.divider, pressed && styles.pressed]}
              onPress={() => setMatchesOpen(open => !open)}
              accessibilityRole="button"
              accessibilityState={{ expanded: matchesOpen }}
            >
              <Text style={styles.label}>{`Recent matches (${lastMatches.length})`}</Text>
              <Ionicons
                name={matchesOpen ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={Colors.text.muted}
              />
            </Pressable>
            {matchesOpen ? (
              <View style={styles.matches}>
                {[...lastMatches]
                  .reverse()
                  .slice(0, MAX_LISTED_MATCHES)
                  .map(match => (
                    <DeadlockMatchRow
                      key={match.matchId}
                      match={match}
                    />
                  ))}
              </View>
            ) : null}
          </>
        ) : null}
        {accountId && lastError ? <Text style={styles.errorPadded}>{lastError}</Text> : null}
      </View>
      {picking ? <DeadlockBehaviorPickerModal onClose={() => setPicking(false)} /> : null}
      {probing && accountId ? (
        <BlitzProbeModal
          accountId={accountId}
          onClose={() => setProbing(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.7 },
  section: { marginTop: 24, marginHorizontal: 16 },
  sectionTitle: {
    color: Colors.text.faint,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: { backgroundColor: Colors.bg.card, borderRadius: 8 },
  connect: { padding: 14, gap: 10 },
  matches: { paddingBottom: 6 },
  hint: { color: Colors.text.muted, fontSize: 13, lineHeight: 18 },
  input: {
    color: Colors.text.primary,
    backgroundColor: Colors.bg.input,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border.default },
  label: { color: Colors.text.secondary, fontSize: 14, flexShrink: 1 },
  value: { color: Colors.text.primary, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  action: { color: Colors.type.desirable, fontSize: 14, fontWeight: '600' },
  error: { color: Colors.status.dangerLight, fontSize: 12 },
  errorPadded: {
    color: Colors.status.dangerLight,
    fontSize: 12,
    lineHeight: 17,
    paddingHorizontal: 14,
    paddingBottom: 12,
  },
});
