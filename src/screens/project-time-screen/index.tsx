import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/button';
import { CueScreenHeader } from '../../components/cues/cue-screen-header';
import { SafeAreaView } from '../../components/safe-area-view';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { useProjectTime } from '../../hooks/use-project-time';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { useSettingsStore } from '../../store/settings-store';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import {
  getBehaviorShare,
  getOverlapMs,
  getProjectTotals,
  mixColors,
  NO_PROJECT,
} from '../../utils/project-time-utils';
import { SUB_NO_XP_COLOR } from '../../utils/sub-behavior-utils';
import { formatHours } from '../../utils/time-utils';
import { NARROW_CONTENT_MAX } from '../../utils/wide-layout-utils';
import { ProjectTimeRangeBar } from './components/project-time-range-bar';
import { ProjectTimeRow } from './components/project-time-row';
import { ProjectTimeSheet } from './components/project-time-sheet';

/** Time per project (sub-behavior name) added up over every behavior that has it, for any dates (REC-155). */
export function ProjectTimeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const hidePrivate = useSettingsStore(state => state.hidePrivate);
  const { choices, behaviors, projects, pieces, firstTs, span } = useProjectTime();
  const [sheetOpen, setSheetOpen] = useState(false);

  const totals = useMemo(() => getProjectTotals(pieces, span.from, span.to), [pieces, span]);
  const overlapMs = useMemo(() => getOverlapMs(behaviors, pieces, span.from, span.to), [behaviors, pieces, span]);
  const total = totals.reduce((sum, item) => sum + item.ms, 0);
  const max = Math.max(1, ...totals.map(item => item.ms));
  const used = new Set(totals.flatMap(item => Object.keys(item.byBehavior))).size;
  const infoOf = (key: string) =>
    (key === NO_PROJECT ? undefined : projects.find(project => project.key === key)) ?? {
      label: 'No project',
      color: SUB_NO_XP_COLOR,
    };

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <CueScreenHeader
        title="Project time"
        right={
          <Button
            variant="icon"
            onPress={() => setSheetOpen(true)}
            accessibilityLabel="Behaviors to count"
          >
            <Ionicons
              name="options-outline"
              size={24}
              color={Colors.text.secondary}
            />
          </Button>
        }
      />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          wideContentStyle(wide, NARROW_CONTENT_MAX, landscape),
          { paddingBottom: 32 + insets.bottom },
        ]}
      >
        {behaviors.length === 0 ? (
          <Text style={styles.empty}>
            Give two behaviors a sub-behavior with the same name, like Recupero, and their time adds up here.
          </Text>
        ) : (
          <>
            <ProjectTimeRangeBar
              span={span}
              firstTs={firstTs}
            />
            <View style={styles.card}>
              <Text
                style={styles.total}
                numberOfLines={1}
              >
                {formatHours(total)}
              </Text>
              <Text style={styles.sub}>
                {total === 0 ? 'No time logged here' : `in ${used} ${used === 1 ? 'behavior' : 'behaviors'}`}
              </Text>
              {total > 0 ? (
                <View style={styles.bar}>
                  {totals.map(item => (
                    <View
                      key={item.key}
                      style={{ flexGrow: item.ms, flexBasis: 0, backgroundColor: infoOf(item.key).color }}
                    />
                  ))}
                </View>
              ) : null}
            </View>
            {totals.map(item => {
              const { label, color } = infoOf(item.key);
              return (
                <ProjectTimeRow
                  key={item.key}
                  label={label}
                  color={color}
                  ms={item.ms}
                  total={total}
                  max={max}
                  parts={behaviors.flatMap((behavior, index) => {
                    const ms = item.byBehavior[behavior.id];
                    if (!ms) return [];
                    return [
                      {
                        behaviorId: behavior.id,
                        name: hidePrivate && behavior.private ? 'Private' : behavior.name,
                        color: mixColors(color, Colors.bg.card, getBehaviorShare(index, behaviors.length)),
                        ms,
                      },
                    ];
                  })}
                  onPress={() =>
                    navigation.navigate(
                      'ProjectTimeDetail',
                      item.key === NO_PROJECT ? undefined : { project: item.key },
                    )
                  }
                />
              );
            })}
            {overlapMs >= 60_000 ? (
              <Text style={styles.note}>{`${formatHours(overlapMs)} was logged twice and counts once.`}</Text>
            ) : null}
          </>
        )}
      </ScrollView>
      {sheetOpen ? (
        <ProjectTimeSheet
          choices={choices}
          onClose={() => setSheetOpen(false)}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  content: { gap: 12, paddingHorizontal: 16 },
  card: { backgroundColor: Colors.bg.card, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13 },
  total: { color: Colors.text.primary, fontSize: 32, fontWeight: '700' },
  sub: { color: Colors.text.muted, fontSize: 13 },
  bar: { flexDirection: 'row', gap: 2, height: 12, borderRadius: 4, overflow: 'hidden', marginTop: 12 },
  note: { color: Colors.text.muted, fontSize: 12, lineHeight: 17, paddingHorizontal: 4 },
  empty: { color: Colors.text.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', padding: 32 },
});
