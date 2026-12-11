import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { useCloudSyncStore } from '../../../store/cloud-sync-store';
import { canSignIn } from '../../../utils/cloud-auth';
import { signIn, signOut, syncNow } from '../../../utils/cloud-sync';
import { describeSyncStatus } from '../../../utils/cloud-sync-status';
import { Colors } from '../../../utils/colors';
import { formatTime } from '../../../utils/time-utils';

/** Sign in with Google to sync behaviors, logs, tasks and settings between the phone and the web version */
export function CloudSyncSection() {
  const user = useCloudSyncStore(state => state.user);
  const authReady = useCloudSyncStore(state => state.authReady);
  const syncing = useCloudSyncStore(state => state.syncing);
  const progress = useCloudSyncStore(state => state.progress);
  const lastSyncAt = useCloudSyncStore(state => state.lastSyncAt);
  const lastResult = useCloudSyncStore(state => state.lastResult);
  const error = useCloudSyncStore(state => state.error);
  const [busy, setBusy] = useState(false);
  const [signInError, setSignInError] = useState<string>();

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setSignInError(undefined);
    try {
      await action();
    } catch (e) {
      setSignInError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const status = describeSyncStatus({ syncing, progress, lastSyncAt, lastResult, error }, ms => formatTime(ms));

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>CLOUD SYNC</Text>
      <View style={styles.card}>
        {!canSignIn ? (
          <Text style={styles.dim}>Cloud sync isn't set up in this version yet.</Text>
        ) : !authReady ? (
          <ActivityIndicator color={Colors.text.dim} />
        ) : user ? (
          <>
            <View style={styles.row}>
              <Ionicons
                name="cloud-done-outline"
                size={20}
                color={Colors.text.white}
              />
              <View style={styles.flex}>
                <Text style={styles.label}>{user.displayName ?? user.email ?? 'Signed in'}</Text>
                {user.email && user.displayName ? <Text style={styles.dim}>{user.email}</Text> : null}
              </View>
            </View>
            <Text style={[styles.dim, error ? styles.error : null]}>{status}</Text>
            <View style={styles.row}>
              <Button
                variant="secondary"
                size="sm"
                onPress={() => run(syncNow)}
                disabled={syncing || busy}
              >
                Sync now
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onPress={() => run(signOut)}
                disabled={busy}
              >
                Sign out
              </Button>
            </View>
          </>
        ) : (
          <>
            <Text style={styles.dim}>
              {Platform.OS === 'web'
                ? 'Sign in with the Google account you use in the phone app to bring your data here.'
                : 'Sign in to sync your data with the web version at recupero.expo.app. It connects Google Health too.'}
            </Text>
            <Button
              variant="secondary"
              onPress={() => run(signIn)}
              disabled={busy}
            >
              {busy ? 'Signing in…' : 'Sign in with Google'}
            </Button>
          </>
        )}
        {signInError ? <Text style={[styles.dim, styles.error]}>{signInError}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
  card: { gap: 10, padding: 16, borderRadius: 12, borderWidth: 1.5, borderColor: Colors.bg.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1 },
  label: { color: Colors.text.muted, fontSize: 16, fontWeight: '600' },
  dim: { color: Colors.text.dim, fontSize: 13 },
  error: { color: Colors.status.dangerLight },
});
