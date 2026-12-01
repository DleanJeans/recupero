import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../../../components/text';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useSettingsStore } from '../../../store/settings-store';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { toDateString } from '../../../utils/date-utils';
import { getTodayTimelineEntries } from '../../../utils/home-timeline-utils';
import { HomeTimelineNow } from './home-timeline-now';
import { HomeTimelineRow } from './home-timeline-row';

/** Routines Timeline tab: today's logs oldest to newest, each a node with its time. Tap one to edit it. */
export function HomeTimeline() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const behaviors = useBehaviorStore(s => s.behaviors);
  const hidePrivate = useSettingsStore(s => s.hidePrivate);
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  const scrollRef = useRef<ScrollView>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const entries = useMemo(
    () => getTodayTimelineEntries(behaviors, toDateString(new Date(), dayCutoffHour), dayCutoffHour, hidePrivate),
    [behaviors, dayCutoffHour, hidePrivate],
  );
  const handleEdit = useCallback(
    (behaviorId: string, logId: string) => {
      navigation.navigate('BehaviorLog', { behaviorId, initialMode: 'log', logId });
    },
    [navigation],
  );

  return (
    <ScrollView
      ref={scrollRef}
      onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
      style={styles.scroll}
      contentContainerStyle={{ paddingTop: 8, paddingBottom: 24 + insets.bottom }}
      showsVerticalScrollIndicator={false}
    >
      {entries.length === 0 && <Text style={styles.empty}>Nothing logged today yet.</Text>}
      {entries.map((entry, index) => (
        <HomeTimelineRow
          key={entry.log.id}
          entry={entry}
          first={index === 0}
          last={false}
          onEdit={handleEdit}
        />
      ))}
      <HomeTimelineNow
        now={now}
        first={entries.length === 0}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  empty: {
    color: Colors.text.faint,
    textAlign: 'center',
    fontSize: 15,
    padding: 48,
  },
});
