import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from '../../components/app-icon';
import { Button } from '../../components/button';
import { ColumnFlow } from '../../components/column-flow';
import { CueScreenHeader } from '../../components/cues/cue-screen-header';
import { IdentityCard } from '../../components/identity/identity-card';
import { IdentityPeriodControl } from '../../components/identity/identity-period-control';
import { SafeAreaView } from '../../components/safe-area-view';
import { Text } from '../../components/text';
import { useIdentityStrength } from '../../hooks/use-identity-period';
import { useIdentityVotes } from '../../hooks/use-identity-votes';
import { useScreenUiStore } from '../../store/screen-ui-store';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { PERIOD_DAYS } from '../../utils/identity-period-utils';
import { DEFAULT_IDENTITY_ICON, formatVotes } from '../../utils/identity-utils';
import { WIDE_CONTENT_MAX } from '../../utils/wide-layout-utils';
import { IdentityTubes } from './components/identity-tubes';

/** "I'm someone who …": one bar per identity, filled by the logs that prove it. */
export function IdentityScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const all = useIdentityVotes();
  const getStrength = useIdentityStrength();
  const period = useScreenUiStore(state => state.identityPeriod);
  const items = all.map(item => ({ ...item, strength: getStrength(item.votes) }));
  const view = useScreenUiStore(state => state.identityView);
  const setView = useScreenUiStore(state => state.setIdentityView);
  const today = items.reduce((sum, { stats }) => sum + stats.today, 0);
  const open = (identityId: string) => navigation.navigate('IdentityVotes', { identityId });
  const create = () => navigation.navigate('IdentityForm');
  const tubes = view === 'tubes';

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <CueScreenHeader
        title="Identity"
        right={
          <View style={styles.actions}>
            {items.length > 0 && (
              <Button
                variant="icon"
                onPress={() => setView(tubes ? 'cards' : 'tubes')}
                accessibilityLabel={tubes ? 'Show as full cards' : 'Show as tubes'}
              >
                <Ionicons
                  name={tubes ? 'reorder-four' : 'stats-chart'}
                  size={24}
                  color={Colors.text.primary}
                />
              </Button>
            )}
            <Button
              variant="icon"
              onPress={create}
              accessibilityLabel="New identity"
            >
              <Ionicons
                name="add"
                size={28}
                color={Colors.text.primary}
              />
            </Button>
          </View>
        }
      />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 32 + insets.bottom }]}>
        {items.length === 0 ? (
          <View style={styles.empty}>
            <AppIcon
              value={DEFAULT_IDENTITY_ICON}
              size={44}
            />
            <Text style={styles.emptyTitle}>Who do you want to be?</Text>
            <Text style={styles.emptyText}>
              Write it as “I'm someone who takes care of my body” and pick the behaviors that prove it. Every log is a
              vote that fills its bar until the log decays, and the logs you already have count too.
            </Text>
            <Button
              variant="primary"
              onPress={create}
              style={styles.emptyButton}
            >
              New identity
            </Button>
          </View>
        ) : (
          <>
            <IdentityPeriodControl />
            <View style={styles.summary}>
              <Text style={styles.summaryToday}>{period === 'all' ? `${formatVotes(today)} today` : 'Strength'}</Text>
              <Text style={styles.summaryCount}>
                {period === 'all'
                  ? `${items.length} ${items.length === 1 ? 'identity' : 'identities'}`
                  : `last ${PERIOD_DAYS[period]} days`}
              </Text>
            </View>
            {tubes ? (
              <IdentityTubes
                items={items}
                onOpen={open}
              />
            ) : (
              <ColumnFlow gap={12}>
                {items.map(({ identity, stats, strength }) => (
                  <IdentityCard
                    key={identity.id}
                    identity={identity}
                    stats={stats}
                    strength={strength}
                    onPress={() => open(identity.id)}
                  />
                ))}
              </ColumnFlow>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  content: { paddingHorizontal: 16 },
  summary: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 2,
    marginBottom: 14,
    marginHorizontal: 2,
    width: '100%',
    maxWidth: WIDE_CONTENT_MAX - 4,
    alignSelf: 'center',
  },
  summaryToday: { color: Colors.text.primary, fontSize: 17, fontWeight: '700' },
  summaryCount: { color: Colors.text.light, fontSize: 15 },
  empty: { alignItems: 'center', gap: 10, paddingTop: 48, paddingHorizontal: 12 },
  emptyTitle: { color: Colors.text.primary, fontSize: 20, fontWeight: '700' },
  emptyText: { color: Colors.text.light, fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 420 },
  emptyButton: { minWidth: 200, marginTop: 10 },
});
