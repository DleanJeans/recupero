import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { SafeAreaView } from '../../components/safe-area-view';
import { ScreenSettingsButton } from '../../components/screen-settings/screen-settings-button';
import { TabHeader } from '../../components/tab-header';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { useFabCollapse } from '../../hooks/use-fab-collapse';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { useCuesStore } from '../../store/cues-store';
import type { CueTriggerType } from '../../types/cue';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { CUE_TRIGGER_TYPES } from '../../utils/cue-utils';
import { AddBehaviorFab } from '../home-screen/components/add-behavior-fab';
import { CueCard } from './components/cue-card';
import { ReminderStatusNotice } from './components/reminder-status-notice';

const TRIGGER_LABELS: Record<CueTriggerType, string> = {
  location: 'Location',
  time: 'Time',
  habit: 'Habit',
  mood: 'Mood',
  body: 'Body',
  app: 'App',
};

export function RemindersScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { collapsed: fabCollapsed, onScroll } = useFabCollapse();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const cues = useCuesStore(state => state.cues);
  const groupedCues = useMemo(
    () => CUE_TRIGGER_TYPES.map(type => ({ type, cues: cues.filter(cue => cue.trigger.type === type) })),
    [cues],
  );

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right', 'bottom']}
    >
      <TabHeader
        title="Reminders"
        actions={<ScreenSettingsButton id="reminders" />}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, wideContentStyle(wide, undefined, landscape)]}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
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
      </ScrollView>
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
    </SafeAreaView>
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
    // Room to scroll the last card above the button
    paddingBottom: 96,
  },
  group: {
    gap: 8,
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
  fab: {
    position: 'absolute',
    right: 16,
  },
});
