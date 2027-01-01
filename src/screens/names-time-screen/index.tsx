import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenFrame } from '../../components/screen-frame';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { useMinuteTick } from '../../hooks/use-minute-tick';
import { useNameSessions } from '../../hooks/use-name-sessions';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { useBehaviorStore } from '../../store/behavior-store';
import { useNameTrackingStore } from '../../store/name-tracking-store';
import { usePeopleStore } from '../../store/people-store';
import { useSettingsStore } from '../../store/settings-store';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { getDayStartTimestamp, toDateString } from '../../utils/date-utils';
import { getChatParts, getProjectParts } from '../../utils/name-tracking-utils';
import { getPersonLabels } from '../../utils/person-label-utils';
import { getSubColor, SUB_COLORS } from '../../utils/sub-behavior-utils';
import { NARROW_CONTENT_MAX } from '../../utils/wide-layout-utils';
import { SettingsRow } from '../chats-projects-screen/components/settings-row';
import { TimeSplitCard } from './components/time-split-card';

/** Today's Claude time by project, and chat time by person. */
export function NamesTimeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const now = useMinuteTick();
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const behaviors = useBehaviorStore(state => state.behaviors);
  const people = usePeopleStore(state => state.people);
  const labels = usePeopleStore(state => getPersonLabels(state.people, state.ties));
  const links = useNameTrackingStore(state => state.links);
  const ignored = useNameTrackingStore(state => state.ignored);
  const { sessions } = useNameSessions();

  const from = getDayStartTimestamp(toDateString(new Date(now), dayCutoffHour), dayCutoffHour);
  const projects = useMemo(() => getProjectParts(behaviors, getSubColor, from, now), [behaviors, from, now]);
  const chats = useMemo(
    () =>
      getChatParts(sessions ?? [], [...links, ...ignored], people, from, now, labels).map((part, index) => ({
        ...part,
        color: part.key ? CHAT_COLORS[index % CHAT_COLORS.length] : undefined,
      })),
    [sessions, links, ignored, people, from, now, labels],
  );

  return (
    <ScreenFrame
      title="Today"
      onClose={() => (navigation.canGoBack() ? navigation.goBack() : navigation.replace('ChatsProjects'))}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          wideContentStyle(wide, NARROW_CONTENT_MAX, landscape),
          { paddingBottom: 24 + insets.bottom },
        ]}
      >
        <TimeSplitCard
          title="Claude and Claude Duet"
          letter="C"
          color="#c96442"
          parts={projects}
          empty="No Claude time logged today."
        />
        <View style={styles.link}>
          <SettingsRow
            first
            label="Project time"
            hint="Every behavior added up, any dates"
            onPress={() => navigation.navigate('ProjectTime')}
          />
        </View>
        <TimeSplitCard
          title="Messenger and WhatsApp"
          letter="M"
          color="#0a84ff"
          parts={chats}
          empty="No chat time read today."
        />
        <Text style={styles.note}>
          The floating timer follows the project you open. Tapping another chip still works, until you open another
          project.
        </Text>
      </ScrollView>
    </ScreenFrame>
  );
}

/** Sky, amber and pink first, so chats don't look like the projects above. */
const CHAT_COLORS = [...SUB_COLORS.slice(2), ...SUB_COLORS.slice(0, 2)];

const styles = StyleSheet.create({
  content: { gap: 12, paddingHorizontal: 16, paddingTop: 4 },
  link: { backgroundColor: Colors.bg.primary, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 2 },
  note: { color: Colors.text.muted, fontSize: 12, lineHeight: 17, paddingHorizontal: 4 },
});
