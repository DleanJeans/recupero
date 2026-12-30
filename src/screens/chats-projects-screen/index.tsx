import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { CueToggle } from '../../components/cues/cue-toggle';
import { ScreenFrame } from '../../components/screen-frame';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { useNameRows } from '../../hooks/use-name-rows';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { useNameTrackingStore } from '../../store/name-tracking-store';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { canReadNames, forgetNames } from '../../utils/name-tracking-sync';
import { NAME_APPS } from '../../utils/name-tracking-utils';
import { NARROW_CONTENT_MAX } from '../../utils/wide-layout-utils';
import { NameAccessNotes } from './components/name-access-notes';
import { SettingsRow } from './components/settings-row';

/** Which apps Recupero reads chat and project names in, the names it found, and whether a chat counts as contact. */
export function ChatsProjectsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const apps = useNameTrackingStore(state => state.apps);
  const setApp = useNameTrackingStore(state => state.setApp);
  const countAsContact = useNameTrackingStore(state => state.countAsContact);
  const setCountAsContact = useNameTrackingStore(state => state.setCountAsContact);
  const { people, projects, reload } = useNameRows();
  const [confirming, setConfirming] = useState(false);
  const readable = canReadNames();

  const fresh = [...people, ...projects].filter(row => !row.target);
  const freshPeople = fresh.some(row => row.kind === 'chat');
  const forget = () => {
    if (!confirming) return setConfirming(true);
    forgetNames(fresh);
    setConfirming(false);
    reload();
  };

  return (
    <ScreenFrame
      title="Chats and projects"
      onClose={() => (navigation.canGoBack() ? navigation.goBack() : navigation.replace('Settings'))}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          wideContentStyle(wide, NARROW_CONTENT_MAX, landscape),
          { paddingBottom: 24 + insets.bottom },
        ]}
      >
        <NameAccessNotes readable={readable} />
        {readable ? (
          <>
            <CueSectionLabel>Track names in</CueSectionLabel>
            <View style={styles.card}>
              {NAME_APPS.map((app, index) => (
                <SettingsRow
                  key={app.id}
                  first={index === 0}
                  letter={app.label === 'Claude Duet' ? 'D' : app.label[0]}
                  color={app.color}
                  label={app.label}
                  hint={app.hint}
                >
                  <CueToggle
                    value={apps[app.id] === true}
                    onValueChange={on => setApp(app.id, on)}
                    accessibilityLabel={`Track names in ${app.label}`}
                  />
                </SettingsRow>
              ))}
            </View>
            <Text style={styles.note}>
              Reads the name at the top of the screen, a thread's ticket code, and the number on WhatsApp's contact info
              page. Skips messages and anything you type.
            </Text>
          </>
        ) : null}

        <CueSectionLabel>Names</CueSectionLabel>
        <View style={styles.card}>
          <SettingsRow
            first
            letter="?"
            color={Colors.typeBtn.neutral}
            label={
              fresh.length > 0 ? `${fresh.length} new name${fresh.length > 1 ? 's' : ''} to match` : 'No new names'
            }
            hint={fresh.length > 0 ? 'Kept on this phone until you match them' : 'What each name counts for'}
            onPress={() =>
              navigation.navigate('Names', { kind: freshPeople || fresh.length === 0 ? 'chat' : 'project' })
            }
          />
          <SettingsRow
            letter="⏱"
            color={Colors.bg.input}
            label="Today"
            hint="Time by project and by person"
            onPress={() => navigation.navigate('NamesTime')}
          />
          {fresh.length > 0 ? (
            <SettingsRow
              label="Forget unmatched names"
              hint="Deletes them and their time"
              action={confirming ? 'Tap again' : 'Delete'}
              onPress={forget}
            />
          ) : null}
        </View>

        <CueSectionLabel>Count a chat as contact</CueSectionLabel>
        <View style={styles.card}>
          <SettingsRow
            first
            label="After 1 minute in the chat"
            hint="Fills Social like a message does"
          >
            <CueToggle
              value={countAsContact}
              onValueChange={setCountAsContact}
              accessibilityLabel="Count a chat as contact"
            />
          </SettingsRow>
        </View>
      </ScrollView>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  content: { gap: 8, paddingHorizontal: 16, paddingTop: 4 },
  card: { backgroundColor: Colors.bg.primary, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 2 },
  note: { color: Colors.text.muted, fontSize: 12, lineHeight: 17, paddingHorizontal: 4, marginBottom: 6 },
});
