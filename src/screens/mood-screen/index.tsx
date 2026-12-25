import { Ionicons } from '@expo/vector-icons';
import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/button';
import { SafeAreaView } from '../../components/safe-area-view';
import { TabHeader } from '../../components/tab-header';
import { wideContentStyle } from '../../components/wide-container';
import { useMoodData } from '../../hooks/use-mood-data';
import { useMoodFactors } from '../../hooks/use-mood-factors';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { useCuesStore } from '../../store/cues-store';
import type { MoodId } from '../../types/cue';
import { Colors } from '../../utils/colors';
import { groupMoodCheckIns, type MoodCheckIn } from '../../utils/mood-utils';
import { MoodDayCard } from './components/mood-day-card';
import { MoodDetailSheet } from './components/mood-detail-sheet';
import { MoodEditSheet } from './components/mood-edit-sheet';
import { MoodFactorsCard } from './components/mood-factors-card';
import { MoodHistoryCard } from './components/mood-history-card';
import { MoodLevelsSheet } from './components/mood-levels-sheet';
import { MoodLogCard, type MoodLogCardHandle } from './components/mood-log-card';
import { MoodMixCard } from './components/mood-mix-card';
import { MoodTimesCard } from './components/mood-times-card';

type Sheet =
  | { kind: 'edit'; date: string; checkIn?: MoodCheckIn }
  | { kind: 'mood'; mood: MoodId }
  | { kind: 'levels' };

/** Mood: log one with a tap, look back by week, month or year, and see what goes with better days. */
export function MoodScreen() {
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const twoPane = useIsLandscape();
  const data = useMoodData();
  const { factors, sleepHours } = useMoodFactors(data);
  // Follows today until you pick a day
  const [picked, setPicked] = useState<string>();
  const [sheet, setSheet] = useState<Sheet>();
  const date = picked ?? data.today;
  const pickDay = (next: string) => setPicked(next === data.today ? undefined : next);
  const closeSheet = () => setSheet(undefined);
  const logCard = useRef<MoodLogCardHandle>(null);

  const openEdit = (checkIn?: MoodCheckIn) => {
    // The same log may still be open at the top with an unsaved note
    logCard.current?.finish();
    const saved = checkIn && groupMoodCheckIns(useCuesStore.getState().moodLogs).find(item => item.key === checkIn.key);
    setSheet({ kind: 'edit', date, checkIn: saved });
  };

  const log = (
    <MoodLogCard
      key="log"
      ref={logCard}
      data={data}
      onLogged={pickDay}
    />
  );
  const history = (
    <MoodHistoryCard
      key="history"
      data={data}
      selected={date}
      onSelect={pickDay}
    />
  );
  const day = (
    <MoodDayCard
      key="day"
      data={data}
      date={date}
      sleepHours={sleepHours.get(date)}
      factors={factors}
      onEdit={openEdit}
      onAdd={() => openEdit()}
    />
  );
  const better = (
    <MoodFactorsCard
      key="factors"
      factors={factors}
    />
  );
  const times = (
    <MoodTimesCard
      key="times"
      data={data}
    />
  );
  const mix = (
    <MoodMixCard
      key="mix"
      data={data}
      onOpenMood={mood => setSheet({ kind: 'mood', mood })}
    />
  );

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <TabHeader
        title="Mood"
        actions={
          <Button
            variant="icon"
            onPress={() => setSheet({ kind: 'levels' })}
            accessibilityLabel="Your moods"
          >
            <Ionicons
              name="options-outline"
              size={22}
              color={Colors.text.light}
            />
          </Button>
        }
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[
          styles.content,
          wideContentStyle(wide, undefined, twoPane),
          { paddingBottom: 72 + insets.bottom },
        ]}
      >
        {twoPane ? (
          <View style={styles.panes}>
            <View style={styles.pane}>{[log, better, times]}</View>
            <View style={styles.pane}>{[history, day, mix]}</View>
          </View>
        ) : (
          [log, history, day, better, times, mix]
        )}
      </ScrollView>

      {sheet?.kind === 'edit' ? (
        <MoodEditSheet
          date={sheet.date}
          checkIn={sheet.checkIn}
          onClose={closeSheet}
        />
      ) : null}
      {sheet?.kind === 'mood' ? (
        <MoodDetailSheet
          mood={sheet.mood}
          data={data}
          onClose={closeSheet}
        />
      ) : null}
      {sheet?.kind === 'levels' ? <MoodLevelsSheet onClose={closeSheet} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  content: { gap: 12, paddingHorizontal: 14, paddingTop: 2 },
  panes: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  pane: { flex: 1, flexBasis: 0, minWidth: 0, gap: 14 },
});
