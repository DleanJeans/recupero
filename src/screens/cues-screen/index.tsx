import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type AddCueOptionKind, AddCueOptionModal } from '../../components/cues/add-cue-option-modal';
import { CheckInCard } from '../../components/cues/check-in/check-in-card';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { CueSegmentedControl } from '../../components/cues/cue-segmented-control';
import { JournalCard } from '../../components/journal/journal-card';
import { SafeAreaView } from '../../components/safe-area-view';
import { TabHeader } from '../../components/tab-header';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { useCustomCueOptions } from '../../hooks/use-custom-cue-options';
import { useFabCollapse } from '../../hooks/use-fab-collapse';
import { useIsLandscape, useIsWide, useMeasuredWidth } from '../../hooks/use-wide-layout';
import { useBehaviorStore } from '../../store/behavior-store';
import { useCuesStore } from '../../store/cues-store';
import { type CuesTab, useScreenUiStore } from '../../store/screen-ui-store';
import type { CueSourceKind, CueTriggerType } from '../../types/cue';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import {
  CUE_TRIGGER_TYPES,
  type CueSource,
  getBodySensationOption,
  getCueSources,
  getCueXpStats,
  getCurrentMood,
  getMoodOption,
  getRecentBodySensation,
} from '../../utils/cue-utils';
import { iconText } from '../../utils/icon-utils';
import { AddBehaviorFab } from '../home-screen/components/add-behavior-fab';
import { ActivityPreview } from './components/activity-preview';
import { CueCard } from './components/cue-card';
import { CueSourceRow } from './components/cue-source-row';
import { ReminderStatusNotice } from './components/reminder-status-notice';

const TABS: ReadonlyArray<{ value: CuesTab; label: string }> = [
  { value: 'cues', label: 'Cues' },
  { value: 'reminders', label: 'Reminders' },
];

const TRIGGER_LABELS: Record<CueTriggerType, string> = {
  location: 'Location',
  time: 'Time',
  habit: 'Habit',
  mood: 'Mood',
  body: 'Body',
  app: 'App',
};

const EMPTY_STATS = { xp: 0, logCount: 0 };

export function CuesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const tab = useScreenUiStore(state => state.cuesTab);
  const setTab = useScreenUiStore(state => state.setCuesTab);
  const { collapsed: fabCollapsed, onScroll } = useFabCollapse();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const [width, onLayout] = useMeasuredWidth();
  const twoPane = landscape;

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right', 'bottom']}
    >
      <TabHeader title="Cues" />
      <View style={[styles.tabs, wideContentStyle(wide, undefined, landscape)]}>
        <CueSegmentedControl
          value={tab}
          options={TABS}
          onChange={setTab}
        />
      </View>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        onLayout={onLayout}
        contentContainerStyle={[
          styles.content,
          tab === 'reminders' && styles.contentWithFab,
          wideContentStyle(wide, undefined, landscape),
        ]}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        {tab === 'cues' ? <CueSourcesTab twoPane={twoPane} /> : <RemindersTab />}
      </ScrollView>
      {tab === 'reminders' && (
        <View
          style={[styles.fab, { bottom: 12 + insets.bottom }]}
          pointerEvents="box-none"
        >
          <AddBehaviorFab
            label="New reminder"
            collapsed={fabCollapsed}
            onPress={() => navigation.navigate('CueForm')}
          />
        </View>
      )}
    </SafeAreaView>
  );
}

/** `twoPane`: wide windows pin Right now on the left and lay places, moods and body out as a grid on the right. */
function CueSourcesTab({ twoPane }: { twoPane: boolean }) {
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
      navigation.navigate('MoodLog');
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

function RemindersTab() {
  const cues = useCuesStore(state => state.cues);
  const groupedCues = useMemo(
    () => CUE_TRIGGER_TYPES.map(type => ({ type, cues: cues.filter(cue => cue.trigger.type === type) })),
    [cues],
  );

  return (
    <>
      <ReminderStatusNotice />

      {cues.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No reminders yet</Text>
          <Text style={styles.emptyBody}>
            Save reminders that suggest behaviours for a place, time, habit, mood or body sensation. Place, time and
            habit reminders notify you when they fire.
          </Text>
        </View>
      ) : (
        groupedCues.map(group =>
          group.cues.length > 0 ? (
            <View
              key={group.type}
              style={styles.group}
            >
              <CueSectionLabel>{TRIGGER_LABELS[group.type]}</CueSectionLabel>
              {group.cues.map(cue => (
                <CueCard
                  key={cue.id}
                  cue={cue}
                />
              ))}
            </View>
          ) : null,
        )
      )}

      <ActivityPreview />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg.primary,
  },
  tabs: {
    paddingHorizontal: 16,
    paddingBottom: 12,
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
  notice: {
    color: Colors.text.muted,
    backgroundColor: Colors.bg.card,
    borderRadius: 10,
    padding: 12,
    fontSize: 12,
    lineHeight: 17,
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
  emptyCard: {
    gap: 5,
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    padding: 18,
  },
  emptyTitle: {
    color: Colors.text.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  emptyBody: {
    color: Colors.text.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  contentWithFab: {
    paddingBottom: 96,
  },
  fab: {
    position: 'absolute',
    right: 16,
  },
  pressed: {
    opacity: 0.7,
  },
});
