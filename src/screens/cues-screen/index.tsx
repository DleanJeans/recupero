import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { type AddCueOptionKind, AddCueOptionModal } from '../../components/cues/add-cue-option-modal';
import { CheckInCard } from '../../components/cues/check-in/check-in-card';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { JournalCard } from '../../components/journal/journal-card';
import { SafeAreaView } from '../../components/safe-area-view';
import { TabHeader } from '../../components/tab-header';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { useCustomCueOptions } from '../../hooks/use-custom-cue-options';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { useBehaviorStore } from '../../store/behavior-store';
import { useCuesStore } from '../../store/cues-store';
import type { CueSourceKind } from '../../types/cue';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import {
  type CueSource,
  getBodySensationOption,
  getCueSources,
  getCueXpStats,
  getCurrentMood,
  getMoodOption,
  getRecentBodySensation,
} from '../../utils/cue-utils';
import { iconText } from '../../utils/icon-utils';
import { ActivityPreview } from './components/activity-preview';
import { CueSourceRow } from './components/cue-source-row';

const EMPTY_STATS = { xp: 0, logCount: 0 };

export function CuesScreen() {
  const wide = useIsWide();
  const landscape = useIsLandscape();

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right', 'bottom']}
    >
      <TabHeader title="Cues" />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, wideContentStyle(wide, undefined, landscape)]}
      >
        <CueSources twoPane={landscape} />
      </ScrollView>
    </SafeAreaView>
  );
}

/** `twoPane`: wide windows pin Right now on the left and lay places, moods and body out as a grid on the right. */
function CueSources({ twoPane }: { twoPane: boolean }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const places = useCuesStore(state => state.places);
  const moodLogs = useCuesStore(state => state.moodLogs);
  const bodyLogs = useCuesStore(state => state.bodyLogs);
  const behaviors = useBehaviorStore(state => state.behaviors);
  const custom = useCustomCueOptions();
  const [adding, setAdding] = useState<AddCueOptionKind>();
  const currentMood = getCurrentMood(moodLogs);
  const recentBody = getRecentBodySensation(bodyLogs);

  const stats = useMemo(() => getCueXpStats(behaviors), [behaviors]);
  const sources = useMemo(() => getCueSources(places, custom), [places, custom]);
  const byKind = useMemo(() => {
    const sorted = (kind: CueSourceKind) =>
      sources
        .filter(source => source.kind === kind)
        // Stable sort keeps the default order for cues with equal XP.
        .sort((a, b) => (stats.get(b.ref)?.xp ?? 0) - (stats.get(a.ref)?.xp ?? 0));
    return { place: sorted('place'), mood: sorted('mood'), body: sorted('body') };
  }, [sources, stats]);

  const openSource = (source: CueSource) => {
    if (source.kind === 'place') {
      navigation.navigate('CueLogs', { cueRef: source.ref });
    } else if (source.kind === 'mood') {
      navigation.navigate('Mood');
    } else {
      navigation.navigate('BodyLog');
    }
  };

  const renderRows = (list: CueSource[]) => {
    const rows = list.map(source => (
      <View
        key={source.ref}
        style={twoPane && styles.gridCell}
      >
        <CueSourceRow
          source={source}
          stats={stats.get(source.ref) ?? EMPTY_STATS}
          onPress={() => openSource(source)}
        />
      </View>
    ));
    return twoPane ? <View style={styles.grid}>{rows}</View> : rows;
  };

  const rightNow = (
    <>
      <CheckInCard />
      <JournalCard />

      <Text style={styles.hint}>XP from behaviours you logged with each cue. Pick cues on the log screen.</Text>
    </>
  );
  const groups = (
    <>
      <View style={styles.group}>
        <SectionHeader
          label="Places"
          action="Manage"
          onAction={() => navigation.navigate('SavedPlaces')}
        />
        {byKind.place.length > 0 ? (
          renderRows(byKind.place)
        ) : (
          <Pressable
            style={({ pressed }) => [styles.emptyRow, pressed && styles.pressed]}
            onPress={() => navigation.navigate('LocationEdit')}
            accessibilityRole="button"
          >
            <Text style={styles.emptyRowText}>No saved places yet. Add one</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.group}>
        <SectionHeader
          label="Moods"
          detail={currentMood ? `Now ${iconText(getMoodOption(currentMood.mood, custom.moods).emoji)}` : undefined}
        />
        {renderRows(byKind.mood)}
        <AddRow
          label="Add a mood"
          onPress={() => setAdding('mood')}
        />
      </View>

      <View style={styles.group}>
        <SectionHeader
          label="Body"
          detail={
            recentBody
              ? `Now ${iconText(getBodySensationOption(recentBody.sensation, custom.sensations).emoji)}`
              : undefined
          }
        />
        {renderRows(byKind.body)}
        <AddRow
          label="Add a body sensation"
          onPress={() => setAdding('body')}
        />
      </View>

      <ActivityPreview />
    </>
  );

  return (
    <>
      {twoPane ? (
        <View style={styles.panes}>
          <View style={styles.sidePane}>{rightNow}</View>
          <View style={styles.mainPane}>{groups}</View>
        </View>
      ) : (
        <>
          {rightNow}
          {groups}
        </>
      )}

      <AddCueOptionModal
        kind={adding}
        onClose={() => setAdding(undefined)}
      />
    </>
  );
}

interface AddRowProps {
  label: string;
  onPress: () => void;
}

function AddRow({ label, onPress }: AddRowProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.emptyRow, styles.addRow, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Ionicons
        name="add"
        size={16}
        color={Colors.text.muted}
      />
      <Text style={styles.emptyRowText}>{label}</Text>
    </Pressable>
  );
}

interface SectionHeaderProps {
  label: string;
  detail?: string;
  action?: string;
  onAction?: () => void;
}

function SectionHeader({ label, detail, action, onAction }: SectionHeaderProps) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionTitle}>
        <CueSectionLabel>{label}</CueSectionLabel>
        {detail ? <Text style={styles.sectionDetail}>{detail}</Text> : null}
      </View>
      {action && onAction ? (
        <Pressable
          onPress={onAction}
          hitSlop={8}
          accessibilityRole="button"
          style={({ pressed }) => pressed && styles.pressed}
        >
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg.primary,
  },
  content: {
    gap: 16,
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  hint: {
    color: Colors.text.muted,
    fontSize: 12,
    lineHeight: 17,
    paddingHorizontal: 4,
  },
  group: {
    gap: 8,
  },
  panes: { flexDirection: 'row', alignItems: 'flex-start', gap: 20 },
  sidePane: { flex: 2, flexBasis: 0, minWidth: 0, maxWidth: 420, gap: 16 },
  mainPane: { flex: 3, flexBasis: 0, minWidth: 0, gap: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  gridCell: { flexGrow: 1, flexBasis: 240 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingRight: 4,
  },
  sectionTitle: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
  },
  sectionDetail: {
    color: Colors.text.faint,
    fontSize: 12,
  },
  sectionAction: {
    color: Colors.text.light,
    fontSize: 12,
    fontWeight: '700',
  },
  emptyRow: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    borderStyle: 'dashed',
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  emptyRowText: {
    color: Colors.text.muted,
    fontSize: 13,
  },
  pressed: {
    opacity: 0.7,
  },
});
