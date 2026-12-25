import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button } from '../../components/button';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { NeedsPanel } from '../../components/needs/needs-panel';
import { PeopleAutoLog } from '../../components/needs/people-auto-log';
import { PersonDialog } from '../../components/needs/person-dialog';
import { SafeAreaView } from '../../components/safe-area-view';
import { TabHeader } from '../../components/tab-header';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { useNeedLevels } from '../../hooks/use-need-levels';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { usePeopleStore } from '../../store/people-store';
import type { Person } from '../../types/person';
import { Colors } from '../../utils/colors';
import { getSocialSummary, type PersonStatus } from '../../utils/social-utils';
import { NARROW_CONTENT_MAX } from '../../utils/wide-layout-utils';
import { JournalPeopleMentions } from './components/journal-people-mentions';
import { PersonRow } from './components/person-row';

/** The Social need, who to reach out to, who you are in touch with, and where they come up in the journal. */
export function SocialScreen() {
  const people = usePeopleStore(state => state.people);
  const contacts = usePeopleStore(state => state.contacts);
  const { needs, now } = useNeedLevels();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const [editing, setEditing] = useState<Person | 'new'>();
  const { reachOut, inTouch } = useMemo(() => getSocialSummary(people, contacts, now), [people, contacts, now]);

  const list = (label: string, statuses: PersonStatus[]) =>
    statuses.length > 0 && (
      <View style={styles.section}>
        <CueSectionLabel>{label}</CueSectionLabel>
        {statuses.map(status => (
          <PersonRow
            key={status.person.id}
            status={status}
            onOpen={() => setEditing(status.person)}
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
        actions={
          <Button
            variant="icon"
            onPress={() => setEditing('new')}
            accessibilityLabel="Add a person"
          >
            <Ionicons
              name="person-add-outline"
              size={21}
              color={Colors.text.secondary}
            />
          </Button>
        }
      />
      <ScrollView contentContainerStyle={[styles.content, wideContentStyle(wide, NARROW_CONTENT_MAX, landscape)]}>
        {needs.some(need => need.id === 'social') && (
          <View style={styles.card}>
            <NeedsPanel onlyIds={['social']} />
          </View>
        )}
        {people.length === 0 && (
          <View style={styles.empty}>
            <Text style={styles.hint}>
              Add people to see how long since you last talked, and to keep their birthday, phone, address and likes.
            </Text>
            <Button
              size="sm"
              onPress={() => setEditing('new')}
            >
              Add a person
            </Button>
          </View>
        )}
        {list('Reach out', reachOut)}
        {list('In touch', inTouch)}
        <JournalPeopleMentions />
        <PeopleAutoLog />
      </ScrollView>
      {editing && (
        <PersonDialog
          person={editing === 'new' ? undefined : editing}
          now={now}
          onClose={() => setEditing(undefined)}
        />
      )}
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
