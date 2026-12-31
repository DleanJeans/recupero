import type { RouteProp } from '@react-navigation/native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BehaviorIcon } from '../../components/behavior-icon';
import { Button } from '../../components/button';
import { CueScreenHeader } from '../../components/cues/cue-screen-header';
import { SafeAreaView } from '../../components/safe-area-view';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { useProjectTime } from '../../hooks/use-project-time';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { useSettingsStore } from '../../store/settings-store';
import type { BehaviorEntry } from '../../types/behavior';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import {
  getBehaviorShare,
  getProjectColumns,
  getProjectLogRows,
  getProjectTotals,
  mixColors,
  NO_PROJECT,
} from '../../utils/project-time-utils';
import { SUB_NO_XP_COLOR } from '../../utils/sub-behavior-utils';
import { formatHours } from '../../utils/time-utils';
import { NARROW_CONTENT_MAX } from '../../utils/wide-layout-utils';
import { SubTagSheet } from '../behavior-screen/components/sub-tag-sheet';
import { ProjectTimeRangeBar } from '../project-time-screen/components/project-time-range-bar';
import { ProjectLogCard } from './components/project-log-card';
import { ProjectTimeChart } from './components/project-time-chart';
import { SameProjectSheet } from './components/same-project-sheet';

/** One project: its time in columns, per behavior, and the logs of all of them in one list. */
export function ProjectTimeDetailScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const key = useRoute<RouteProp<RootStackParamList, 'ProjectTimeDetail'>>().params?.project ?? NO_PROJECT;
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const hidePrivate = useSettingsStore(state => state.hidePrivate);
  const { behaviors, projects, pieces, firstTs, span, dayCutoffHour, hour12 } = useProjectTime();
  const [tagging, setTagging] = useState<{ behaviorId: string; logId: string }>();
  const [joining, setJoining] = useState(false);

  const project = key === NO_PROJECT ? undefined : projects.find(item => item.key === key);
  const color = project?.color ?? SUB_NO_XP_COLOR;
  const total = useMemo(
    () => getProjectTotals(pieces, span.from, span.to).find(item => item.key === key),
    [pieces, span, key],
  );
  const columns = useMemo(() => getProjectColumns(pieces, key, span.buckets), [pieces, key, span]);
  const rows = useMemo(
    () => getProjectLogRows(pieces, key, span.from, span.to, dayCutoffHour),
    [pieces, key, span, dayCutoffHour],
  );
  const parts = behaviors.map((behavior, index) => ({
    id: behavior.id,
    behavior,
    color: mixColors(color, Colors.bg.card, getBehaviorShare(index, behaviors.length)),
    ms: total?.byBehavior[behavior.id] ?? 0,
  }));
  const nameOf = (behavior: BehaviorEntry) => (hidePrivate && behavior.private ? 'Private' : behavior.name);
  const tagBehavior = tagging && behaviors.find(behavior => behavior.id === tagging.behaviorId);
  const tagLog = tagBehavior?.logs.find(log => log.id === tagging?.logId);

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <CueScreenHeader
        title={project?.label ?? 'No project'}
        showBalance={false}
      />
      <FlatList
        data={rows}
        keyExtractor={row => row.id}
        contentContainerStyle={[
          styles.content,
          wideContentStyle(wide, NARROW_CONTENT_MAX, landscape),
          { paddingBottom: 32 + insets.bottom },
        ]}
        ListHeaderComponent={
          <View style={styles.header}>
            <ProjectTimeRangeBar
              span={span}
              firstTs={firstTs}
            />
            <View style={styles.card}>
              <Text
                style={styles.total}
                numberOfLines={1}
              >
                {formatHours(total?.ms ?? 0)}
              </Text>
              <ProjectTimeChart
                // A column picked on other dates means nothing on these
                key={`${span.from}-${span.buckets.length}`}
                buckets={span.buckets}
                columns={columns}
                behaviors={[...parts].reverse()}
              />
              <View style={styles.sources}>
                {parts
                  .filter(part => part.ms > 0)
                  .map(part => (
                    <View
                      key={part.id}
                      style={styles.source}
                    >
                      <View style={[styles.dot, { backgroundColor: part.color }]} />
                      <BehaviorIcon
                        behavior={part.behavior}
                        size={20}
                      />
                      <Text
                        style={styles.sourceName}
                        numberOfLines={1}
                      >
                        {nameOf(part.behavior)}
                      </Text>
                      <Text
                        style={styles.sourceValue}
                        numberOfLines={1}
                      >
                        {formatHours(part.ms)}
                      </Text>
                    </View>
                  ))}
              </View>
            </View>
          </View>
        }
        renderItem={({ item }) => {
          if (item.type === 'day') {
            return (
              <View style={styles.day}>
                <Text
                  style={styles.dayLabel}
                  numberOfLines={1}
                >
                  {item.label}
                </Text>
                <View style={styles.line} />
                <Text
                  style={styles.dayValue}
                  numberOfLines={1}
                >
                  {formatHours(item.ms)}
                </Text>
              </View>
            );
          }
          const behavior = behaviors.find(entry => entry.id === item.behaviorId);
          if (!behavior) return null;
          return (
            <ProjectLogCard
              behavior={behavior}
              name={nameOf(behavior)}
              log={item.log}
              ms={item.ms}
              countedMs={item.countedMs}
              hour12={hour12}
              onPress={() => navigation.navigate('BehaviorLog', { behaviorId: behavior.id, logId: item.log.id })}
              onPickProject={
                project ? undefined : () => setTagging({ behaviorId: behavior.id, logId: item.log.id })
              }
            />
          );
        }}
        ListFooterComponent={
          project && (projects.length > 1 || project.alsoNamed.length > 0) ? (
            <Button
              style={styles.same}
              onPress={() => setJoining(true)}
            >
              Same as another project…
            </Button>
          ) : null
        }
      />
      {tagBehavior && tagLog ? (
        <SubTagSheet
          behavior={tagBehavior}
          log={tagLog}
          onClose={() => setTagging(undefined)}
        />
      ) : null}
      {joining && project ? (
        <SameProjectSheet
          project={project}
          projects={projects}
          onJoined={joined => {
            setJoining(false);
            navigation.setParams({ project: joined });
          }}
          onClose={() => setJoining(false)}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  content: { paddingHorizontal: 16 },
  header: { gap: 12, marginBottom: 4 },
  card: { backgroundColor: Colors.bg.card, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13 },
  total: { color: Colors.text.primary, fontSize: 32, fontWeight: '700' },
  sources: { marginTop: 8 },
  source: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 36 },
  dot: { width: 11, height: 11, borderRadius: 4 },
  sourceName: { flex: 1, minWidth: 0, color: Colors.text.secondary, fontSize: 14 },
  sourceValue: { flexShrink: 0, color: Colors.text.primary, fontSize: 14, fontWeight: '700' },
  day: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, marginBottom: 6 },
  dayLabel: { color: Colors.text.secondary, fontSize: 13, fontWeight: '700' },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: Colors.border.dim },
  dayValue: { color: Colors.text.muted, fontSize: 12 },
  same: { marginTop: 12 },
});
