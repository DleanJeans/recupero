import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../../../components/text';
import { wideContentStyle } from '../../../components/wide-container';
import { useIsWide } from '../../../hooks/use-wide-layout';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useSettingsStore } from '../../../store/settings-store';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { toDateString } from '../../../utils/date-utils';
import { buildTimelineItems, getTodayTimelineEntries } from '../../../utils/home-timeline-utils';
import { NARROW_CONTENT_MAX, orderTimeline } from '../../../utils/wide-layout-utils';
import { HomeTimelineNow } from './home-timeline-now';
import { HomeTimelineRow } from './home-timeline-row';
import { HomeTimelineWakeRow } from './home-timeline-wake-row';
import { PlaceVisitAskCards } from './place-visit-ask-cards';
import { UpNextCard } from './up-next-card';

/**
 * Routines Timeline tab: today's logs oldest to newest, each a node with its time. Tap one to edit it.
 * Flipped from the header, Now sits on top and logs run newest to oldest. Wide windows centre a capped column.
 */
export function HomeTimeline() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const behaviors = useBehaviorStore(s => s.behaviors);
  const hidePrivate = useSettingsStore(s => s.hidePrivate);
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  const newestFirst = useSettingsStore(s => s.timelineNewestFirst);
  const wide = useIsWide();
  const scrollRef = useRef<ScrollView>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  // From the ticking clock, so a Timeline left open moves on when the day changes
  const today = toDateString(new Date(now), dayCutoffHour);
  const entries = useMemo(
    () => getTodayTimelineEntries(behaviors, today, dayCutoffHour, hidePrivate),
    [behaviors, today, dayCutoffHour, hidePrivate],
  );
  const ordered = useMemo(() => orderTimeline(buildTimelineItems(entries), newestFirst), [entries, newestFirst]);
  const scrollToNow = useCallback(() => {
    if (newestFirst) scrollRef.current?.scrollTo({ y: 0, animated: false });
    else scrollRef.current?.scrollToEnd({ animated: false });
  }, [newestFirst]);
  // A flip keeps the list's height, so the size change below doesn't fire for it
  useEffect(() => {
    const frame = requestAnimationFrame(scrollToNow);
    return () => cancelAnimationFrame(frame);
  }, [scrollToNow]);
  const handleEdit = useCallback(
    (behaviorId: string, logId: string) => {
      navigation.navigate('BehaviorLog', { behaviorId, initialMode: 'log', logId });
    },
    [navigation],
  );

  const nowNode = (
    <HomeTimelineNow
      now={now}
      first={entries.length === 0}
      flipped={newestFirst}
    />
  );

  /** What comes after Now, on its far side from the logs. */
  const nextNode = (
    <View style={styles.next}>
      <PlaceVisitAskCards />
      <UpNextCard />
    </View>
  );

  return (
    <ScrollView
      ref={scrollRef}
      onContentSizeChange={scrollToNow}
      style={styles.scroll}
      contentContainerStyle={[
        { paddingTop: 8, paddingBottom: 24 + insets.bottom },
        wideContentStyle(wide, NARROW_CONTENT_MAX),
      ]}
      showsVerticalScrollIndicator={false}
    >
      {newestFirst && nextNode}
      {newestFirst && nowNode}
      {entries.length === 0 && <Text style={styles.empty}>Nothing logged today yet.</Text>}
      <View>
        {ordered.map((item, index) => {
          const Row = item.wake ? HomeTimelineWakeRow : HomeTimelineRow;
          return (
            <Row
              key={item.key}
              entry={item.entry}
              first={!newestFirst && index === 0}
              last={newestFirst && index === ordered.length - 1}
              onEdit={handleEdit}
            />
          );
        })}
      </View>
      {!newestFirst && nowNode}
      {!newestFirst && nextNode}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  next: {
    paddingTop: 8,
  },
  empty: {
    color: Colors.text.faint,
    textAlign: 'center',
    fontSize: 15,
    padding: 48,
  },
});
