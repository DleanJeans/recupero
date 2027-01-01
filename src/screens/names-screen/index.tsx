import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenFrame } from '../../components/screen-frame';
import { SegmentedControl } from '../../components/segmented-control';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { type MatchedNameRow, useNameRows } from '../../hooks/use-name-rows';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import type { NameKind } from '../../types/name-tracking';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { NARROW_CONTENT_MAX } from '../../utils/wide-layout-utils';
import { MatchNameSheet } from './components/match-name-sheet';
import { NameRowItem } from './components/name-row-item';

/** The chat and project names read on the phone, each with the person or sub-behavior its time goes to. */
export function NamesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Names'>>();
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const [kind, setKind] = useState<NameKind>(params?.kind === 'project' ? 'project' : 'chat');
  const [matching, setMatching] = useState<MatchedNameRow>();
  const { people, projects, sessions } = useNameRows();
  const rows = kind === 'chat' ? people : projects;

  return (
    <ScreenFrame
      title="Names"
      onClose={() => (navigation.canGoBack() ? navigation.goBack() : navigation.replace('ChatsProjects'))}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          wideContentStyle(wide, NARROW_CONTENT_MAX, landscape),
          { paddingBottom: 24 + insets.bottom },
        ]}
      >
        <SegmentedControl
          options={[
            { id: 'chat', label: 'People' },
            { id: 'project', label: 'Projects' },
          ]}
          value={kind}
          onChange={next => {
            setKind(next);
            // Kept in the screen's params, so a reload comes back to this tab
            navigation.setParams({ kind: next });
          }}
          fit
        />
        {rows.length > 0 ? (
          <View style={styles.card}>
            {rows.map((row, index) => (
              <NameRowItem
                key={row.id}
                row={row}
                first={index === 0}
                onPress={() => setMatching(row)}
              />
            ))}
          </View>
        ) : sessions ? (
          <Text style={styles.empty}>
            {kind === 'chat'
              ? 'No chats yet. Open one in an app you track and it shows up here.'
              : 'No projects yet. Open one in Claude or Claude Duet and it shows up here.'}
          </Text>
        ) : null}
        <Text style={styles.note}>
          {kind === 'chat'
            ? 'Names that are already in People, or are a nickname there, match by themselves.'
            : 'A thread title that starts with a code, like REC-12, counts for that code. Names the same as a sub-behaviour match by themselves.'}
        </Text>
      </ScrollView>
      {matching ? (
        <MatchNameSheet
          row={matching}
          onClose={() => setMatching(undefined)}
        />
      ) : null}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  content: { gap: 10, paddingHorizontal: 16, paddingTop: 4 },
  card: { backgroundColor: Colors.bg.primary, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 2 },
  empty: { color: Colors.text.muted, fontSize: 14, lineHeight: 20, paddingVertical: 12, paddingHorizontal: 4 },
  note: { color: Colors.text.muted, fontSize: 12, lineHeight: 17, paddingHorizontal: 4 },
});
