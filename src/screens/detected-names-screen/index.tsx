import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenFrame } from '../../components/screen-frame';
import { SocialIcon } from '../../components/social-icon';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { useDetectedNames } from '../../hooks/use-detected-names';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { usePeopleStore } from '../../store/people-store';
import type { NameTarget } from '../../types/name-tracking';
import type { RootStackParamList } from '../../types/navigation';
import type { SocialApp } from '../../types/person';
import { Colors } from '../../utils/colors';
import { assignSocialName, type DetectedName } from '../../utils/detected-name-utils';
import { matchName } from '../../utils/name-tracking-sync';
import { nameLinkId } from '../../utils/name-tracking-utils';
import { collectSeenNames } from '../../utils/seen-names-sync';
import { SOCIAL_APPS } from '../../utils/social-name-utils';
import { NARROW_CONTENT_MAX } from '../../utils/wide-layout-utils';
import { MatchNameSheet } from '../names-screen/components/match-name-sheet';
import { DetectedNameRow } from './components/detected-name-row';

/** Who was detected in which chat app, and whether they are in People. */
export function DetectedNamesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const rows = useDetectedNames();
  const [filter, setFilter] = useState<SocialApp>();
  const [now] = useState(() => Date.now());
  const [assigning, setAssigning] = useState<DetectedName>();
  const assign = (row: DetectedName, target: NameTarget | undefined) => {
    if (target?.type !== 'person') return;
    const { people, updatePerson } = usePeopleStore.getState();
    for (const person of assignSocialName(people, target.personId, row.name, row.apps)) {
      updatePerson(person.id, person);
    }
  };
  // The same choice as Ignore on the Names screen, so it can be matched again from there
  const ignore = (name: string) => {
    matchName({ kind: 'chat', name }, { type: 'ignored' }).catch(error =>
      console.warn('Ignoring a name failed', error),
    );
  };
  useEffect(() => {
    collectSeenNames().catch(() => undefined);
  }, []);

  const apps = SOCIAL_APPS.filter(app => rows.some(row => row.apps.some(id => id === app.id)));
  const shown = filter ? rows.filter(row => row.apps.includes(filter)) : rows;
  const chip = (id: SocialApp | undefined, label: string) => (
    <Pressable
      key={id ?? 'all'}
      style={[styles.chip, filter === id && styles.chipOn]}
      onPress={() => setFilter(id)}
      accessibilityRole="button"
      accessibilityState={{ selected: filter === id }}
    >
      {id ? (
        <SocialIcon
          app={id}
          size={14}
        />
      ) : null}
      <Text style={styles.chipText}>{label}</Text>
    </Pressable>
  );

  return (
    <>
      <ScreenFrame
        title="Detected in apps"
        onClose={() => (navigation.canGoBack() ? navigation.goBack() : navigation.replace('Social'))}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            wideContentStyle(wide, NARROW_CONTENT_MAX, landscape),
            { paddingBottom: 24 + insets.bottom },
          ]}
        >
          {apps.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
            >
              {chip(undefined, 'All')}
              {apps.map(app => chip(app.id as SocialApp, app.label))}
            </ScrollView>
          ) : null}
          {shown.map(row => (
            <DetectedNameRow
              key={row.name.toLowerCase()}
              row={row}
              now={now}
              onOpen={() => navigation.navigate('Person', { personId: row.person?.id })}
              onAssign={() => setAssigning(row)}
              onIgnore={() => ignore(row.name)}
            />
          ))}
          <Text style={styles.note}>
            {rows.length === 0 ? 'No names yet. ' : ''}
            Names come from chats you open and from notifications, and stay on this phone. Hold a name to change who it
            is. Message text is never read.
          </Text>
        </ScrollView>
      </ScreenFrame>
      {assigning ? (
        <MatchNameSheet
          row={{
            id: nameLinkId('chat', assigning.name),
            kind: 'chat',
            name: assigning.name,
            target: assigning.person ? { type: 'person', personId: assigning.person.id } : undefined,
          }}
          onPicked={target => assign(assigning, target)}
          onClose={() => setAssigning(undefined)}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  content: { gap: 8, paddingHorizontal: 16, paddingTop: 4 },
  chips: { gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.bg.input,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipOn: { backgroundColor: Colors.border.dim },
  chipText: { color: Colors.text.secondary, fontSize: 13 },
  note: { color: Colors.text.muted, fontSize: 12, lineHeight: 17, paddingHorizontal: 4 },
});
