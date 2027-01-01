import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button } from '../../components/button';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { NeedsPanel } from '../../components/needs/needs-panel';
import { PeopleAutoLog } from '../../components/needs/people-auto-log';
import { AddTiesScreen } from '../../components/people/add-ties-screen';
import { GroupEditorSheet } from '../../components/people/group-editor-sheet';
import { SafeAreaView } from '../../components/safe-area-view';
import { TabHeader } from '../../components/tab-header';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { useNeedLevels } from '../../hooks/use-need-levels';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { usePanelProfileStore } from '../../store/panel-profile-store';
import { usePeopleStore } from '../../store/people-store';
import { useScreenUiStore } from '../../store/screen-ui-store';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { ME_ID } from '../../utils/people-map-utils';
import { getSocialSummary, type PersonStatus } from '../../utils/social-utils';
import { NARROW_CONTENT_MAX } from '../../utils/wide-layout-utils';
import { DeceasedRow } from './components/deceased-row';
import { DetectedNamesLink } from './components/detected-names-link';
import { JournalPeopleMentions } from './components/journal-people-mentions';
import { PeopleMap } from './components/people-map';
import { PersonRow } from './components/person-row';
import { SelfRow } from './components/self-row';
import { SocialTabs } from './components/social-tabs';

/** The Social need, who to reach out to, who you are in touch with, and where they come up in the journal. The Map
 *  tab shows the same people as a family tree and a friend circle. */
export function SocialScreen() {
  const people = usePeopleStore(state => state.people);
  const contacts = usePeopleStore(state => state.contacts);
  const { needs, now } = useNeedLevels();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const tab = useScreenUiStore(state => state.socialTab);
  const setTab = useScreenUiStore(state => state.setSocialTab);
  const addPerson = () => navigation.navigate('Person');
  // What the Map tab's top buttons open
  const [mapDialog, setMapDialog] = useState<'add' | 'group'>();
  const closeMapDialog = () => setMapDialog(undefined);
  const { reachOut, inTouch, deceased } = useMemo(
    () => getSocialSummary(people, contacts, now),
    [people, contacts, now],
  );

  const list = (label: string, statuses: PersonStatus[]) =>
    statuses.length > 0 && (
      <View style={styles.section}>
        <CueSectionLabel>{label}</CueSectionLabel>
        {statuses.map(status => (
          <PersonRow
            key={status.person.id}
            status={status}
            onOpen={() => navigation.navigate('Person', { personId: status.person.id })}
          />
        ))}
      </View>
    );

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right', 'bottom']}
    >
      <TabHeader
        title="Social"
        titleContent={
          <SocialTabs
            active={tab}
            onChange={next => {
              if (next !== tab) usePanelProfileStore.getState().leave(() => setTab(next));
            }}
          />
        }
        actions={
          <>
            {tab === 'map' ? (
              <Button
                variant="icon"
                onPress={() => setMapDialog('group')}
                accessibilityLabel="New group"
              >
                <Ionicons
                  name="people-circle-outline"
                  size={24}
                  color={Colors.text.secondary}
                />
              </Button>
            ) : null}
            <Button
              variant="icon"
              onPress={tab === 'map' ? () => setMapDialog('add') : addPerson}
              accessibilityLabel={tab === 'map' ? 'Add people' : 'Add a person'}
            >
              <Ionicons
                name="person-add-outline"
                size={21}
                color={Colors.text.secondary}
              />
            </Button>
          </>
        }
      />
      {tab === 'map' ? (
        <PeopleMap />
      ) : (
        <ScrollView contentContainerStyle={[styles.content, wideContentStyle(wide, NARROW_CONTENT_MAX, landscape)]}>
          {needs.some(need => need.id === 'social') && (
            <View style={styles.card}>
              <NeedsPanel onlyIds={['social']} />
            </View>
          )}
          <SelfRow onOpen={() => navigation.navigate('Person', { personId: ME_ID })} />
          {people.length === 0 && (
            <View style={styles.empty}>
              <Text style={styles.hint}>
                Add people to see how long since you last talked, and to keep their birthday, phone, address and likes.
              </Text>
              <Button
                size="sm"
                onPress={addPerson}
              >
                Add a person
              </Button>
            </View>
          )}
          {list('Reach out', reachOut)}
          {list('In touch', inTouch)}
          {deceased.length > 0 && (
            <View style={styles.section}>
              <CueSectionLabel>Deceased</CueSectionLabel>
              {deceased.map(person => (
                <DeceasedRow
                  key={person.id}
                  person={person}
                  onOpen={() => navigation.navigate('Person', { personId: person.id })}
                />
              ))}
            </View>
          )}
          <JournalPeopleMentions />
          <DetectedNamesLink />
          <PeopleAutoLog />
        </ScrollView>
      )}
      {mapDialog === 'add' ? <AddTiesScreen onClose={closeMapDialog} /> : null}
      {mapDialog === 'group' ? <GroupEditorSheet onClose={closeMapDialog} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  // Room for the timer pills floating at the bottom
  content: { gap: 16, paddingHorizontal: 16, paddingBottom: 72 },
  section: { gap: 8 },
  card: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  empty: { gap: 10, alignItems: 'flex-start' },
  hint: { color: Colors.text.muted, fontSize: 13, lineHeight: 19 },
});
