import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, SectionList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/button';
import { CueScreenHeader } from '../../components/cues/cue-screen-header';
import { IdentityPeriodControl } from '../../components/identity/identity-period-control';
import { SafeAreaView } from '../../components/safe-area-view';
import { Text } from '../../components/text';
import { useIdentityStrength } from '../../hooks/use-identity-period';
import { useVotesOf } from '../../hooks/use-identity-votes';
import { useIsLandscape } from '../../hooks/use-wide-layout';
import { useBehaviorStore } from '../../store/behavior-store';
import { useIdentitiesStore } from '../../store/identities-store';
import { useSettingsStore } from '../../store/settings-store';
import type { IdentityVote } from '../../types/identity';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { describeDay } from '../../utils/date-utils';
import { findTarget, getTargetName } from '../../utils/identity-target-utils';
import { formatVotes, getVoterName, groupVotesByDay, stackVotes } from '../../utils/identity-utils';
import { DETAILS_SIDE_PANE_WIDTH, WIDE_CONTENT_MAX } from '../../utils/wide-layout-utils';
import { IdentityHero } from './components/identity-hero';
import { VoteFilterChips } from './components/vote-filter-chips';
import { VoteRow } from './components/vote-row';

type IdentityVotesRoute = NativeStackScreenProps<RootStackParamList, 'IdentityVotes'>['route'];

/** One identity: its bar and every log that voted for it, newest first. */
export function IdentityVotesScreen() {
  const insets = useSafeAreaInsets();
  const landscape = useIsLandscape();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { identityId } = useRoute<IdentityVotesRoute>().params;
  const identity = useIdentitiesStore(
    useCallback(state => state.identities.find(item => item.id === identityId), [identityId]),
  );
  const behaviors = useBehaviorStore(state => state.behaviors);
  const categories = useBehaviorStore(state => state.categories);
  const hidePrivate = useSettingsStore(state => state.hidePrivate);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const { votes: allVotes, stats } = useVotesOf(identity?.voters ?? NO_VOTERS);
  const getStrength = useIdentityStrength();
  const strength = useMemo(() => getStrength(allVotes), [getStrength, allVotes]);
  /** The votes of the picked period: what the chips count and the list shows. */
  const votes = strength?.votes ?? allVotes;
  const [selectedId, setSelectedId] = useState<string>();

  const voters = useMemo(
    () =>
      new Map(
        (identity?.voters ?? []).flatMap(voter => {
          const { behaviorId } = voter;
          const found = voter.mode === 'target' && findTarget(voter, categories);
          if (found)
            return [
              [behaviorId, { id: behaviorId, icon: found.category.emoji, name: getTargetName(found.field) }] as const,
            ];
          if (voter.categoryId) {
            const category = categories.find(({ id }) => id === voter.categoryId);
            return category
              ? [[behaviorId, { id: behaviorId, icon: category.emoji, name: category.name }] as const]
              : [];
          }
          const behavior = behaviors.find(item => item.id === behaviorId);
          return behavior
            ? [
                [
                  behaviorId,
                  { id: behaviorId, icon: behavior.icon, name: getVoterName(behavior, hidePrivate) },
                ] as const,
              ]
            : [];
        }),
      ),
    [identity?.voters, behaviors, categories, hidePrivate],
  );
  const filters = useMemo(
    () =>
      [...voters.values()].map(voter => ({
        ...voter,
        count: votes.filter(vote => (vote.voterId ?? vote.behaviorId) === voter.id).length,
      })),
    [voters, votes],
  );
  const days = useMemo(
    () =>
      groupVotesByDay(
        selectedId ? votes.filter(vote => (vote.voterId ?? vote.behaviorId) === selectedId) : votes,
        dayCutoffHour,
      ).map(({ title, data }) => ({ title, count: data.length, data: stackVotes(data) })),
    [votes, selectedId, dayCutoffHour],
  );
  const openVote = useCallback(
    (vote: IdentityVote, times: number) => {
      if (vote.urge) navigation.navigate('Cravings');
      // Several logs: the behaviour's log list has them all
      else if (times > 1 && !vote.reachedBy) navigation.navigate('BehaviorLog', { behaviorId: vote.behaviorId });
      else {
        const { behaviorId, logId } = vote.reachedBy ?? { behaviorId: vote.behaviorId, logId: vote.id };
        navigation.navigate('BehaviorLog', { behaviorId, initialMode: 'log', logId });
      }
    },
    [navigation],
  );

  const hero = identity && (
    <>
      <IdentityPeriodControl />
      <IdentityHero
        identity={identity}
        stats={stats}
        strength={strength}
      />
    </>
  );
  const list = (
    <SectionList
      style={styles.list}
      sections={days}
      keyExtractor={({ vote }) => vote.id}
      stickySectionHeadersEnabled={false}
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 + insets.bottom }}
      ListHeaderComponent={
        <>
          {!landscape && hero}
          {filters.length > 0 && (
            <VoteFilterChips
              total={votes.length}
              filters={filters}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
          )}
        </>
      }
      ListEmptyComponent={
        <Text style={styles.empty}>
          {voters.size === 0
            ? 'No behaviors yet. Tap the pencil to add the ones that prove it.'
            : allVotes.length === 0
              ? 'No votes yet.'
              : 'No votes in this period.'}
        </Text>
      }
      renderSectionHeader={({ section }) => (
        <View style={styles.day}>
          <Text style={styles.dayName}>{describeDay(section.title, dayCutoffHour)}</Text>
          <Text style={styles.dayCount}>{formatVotes(section.count)}</Text>
        </View>
      )}
      renderItem={({ item, index, section }) => {
        const { vote, times } = item;
        const behavior = vote.voterId ? behaviors.find(({ id }) => id === vote.behaviorId) : undefined;
        const voter = behavior
          ? { icon: behavior.icon, name: getVoterName(behavior, hidePrivate) }
          : voters.get(vote.behaviorId);
        if (!voter) return null;
        return (
          <VoteRow
            vote={vote}
            times={times}
            icon={voter.icon}
            name={voter.name}
            first={index === 0}
            last={index === section.data.length - 1}
            onPress={openVote}
          />
        );
      }}
    />
  );

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <CueScreenHeader
        title="Votes"
        right={
          <Button
            variant="icon"
            onPress={() => navigation.navigate('IdentityForm', { identityId })}
            accessibilityLabel="Edit identity"
          >
            <Ionicons
              name="create-outline"
              size={24}
              color={Colors.text.primary}
            />
          </Button>
        }
      />
      {!identity ? (
        <Text style={styles.empty}>This identity was deleted.</Text>
      ) : landscape ? (
        <View style={styles.panes}>
          <ScrollView
            style={styles.side}
            contentContainerStyle={styles.sideContent}
          >
            {hero}
          </ScrollView>
          {list}
        </View>
      ) : (
        list
      )}
    </SafeAreaView>
  );
}

const NO_VOTERS: [] = [];

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  panes: { flex: 1, flexDirection: 'row', width: '100%', maxWidth: WIDE_CONTENT_MAX, alignSelf: 'center' },
  side: { flexGrow: 0, flexShrink: 1, width: DETAILS_SIDE_PANE_WIDTH },
  sideContent: { paddingHorizontal: 20, paddingTop: 12 },
  list: { flex: 1 },
  day: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: 16,
    marginBottom: 8,
    marginHorizontal: 4,
  },
  dayName: { color: Colors.text.primary, fontSize: 15, fontWeight: '700' },
  dayCount: { color: Colors.text.light, fontSize: 13 },
  empty: { color: Colors.text.light, fontSize: 15, lineHeight: 22, textAlign: 'center', padding: 24 },
});
