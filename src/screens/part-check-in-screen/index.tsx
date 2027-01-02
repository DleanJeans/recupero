import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from '../../components/app-icon';
import { Button } from '../../components/button';
import { CueScreenHeader } from '../../components/cues/cue-screen-header';
import { PartsHidden } from '../../components/parts/parts-hidden';
import { SafeAreaView } from '../../components/safe-area-view';
import { Text } from '../../components/text';
import { PART_ROLES, SELF_COLOR } from '../../data/parts-guide';
import { useMeasuredSize } from '../../hooks/use-measured-size';
import { usePartMeeting } from '../../hooks/use-part-meeting';
import { useTodayStr } from '../../hooks/use-today-str';
import { usePartsStore } from '../../store/parts-store';
import { useSettingsStore } from '../../store/settings-store';
import { Colors } from '../../utils/colors';
import { PART_TEXT } from '../../utils/part-styles';
import { CheckInDone } from './components/check-in-done';
import { CheckInTile } from './components/check-in-tile';
import { FeelingCard } from './components/feeling-card';

const SHORT_HEIGHT = 480;
const TILE_MIN = 108;
const GAP = 10;

/** A minute a day: who's here right now, and what that part of me feels. */
export function PartCheckInScreen() {
  const insets = useSafeAreaInsets();
  const hidden = useSettingsStore(state => state.hidePrivate);
  const parts = usePartsStore(state => state.parts);
  const markSeen = usePartsStore(state => state.markSeen);
  const today = useTodayStr();
  const { meet } = usePartMeeting();
  const [{ width, height }, onLayout] = useMeasuredSize();
  const [gridWidth, setGridWidth] = useState(0);
  /** Who was tapped, in tap order, with what it feels. */
  const [here, setHere] = useState<{ id: string; feeling: string }[]>([]);
  const [done, setDone] = useState(false);

  if (hidden) return <PartsHidden />;
  const seen = Object.fromEntries(here.map(({ id, feeling }) => [id, feeling]));
  if (done) return <CheckInDone seen={seen} />;

  const short = width > height && height < SHORT_HEIGHT;
  const columns = Math.max(3, Math.floor((gridWidth + GAP) / (TILE_MIN + GAP)));
  const tileWidth = Math.floor((gridWidth - GAP * (columns - 1)) / columns);
  const toggle = (id: string) =>
    setHere(current =>
      current.some(one => one.id === id) ? current.filter(one => one.id !== id) : [...current, { id, feeling: '' }],
    );

  const question = (
    <View style={styles.question}>
      <Text style={styles.title}>Who’s here right now?</Text>
      <Text style={styles.text}>Stop for a breath and notice. Tap whoever showed up.</Text>
    </View>
  );
  const feelings = here.length ? (
    here.map(({ id, feeling }) => {
      const part = parts.find(one => one.id === id);
      return part ? (
        <FeelingCard
          key={id}
          part={part}
          feeling={feeling}
          onChange={next =>
            setHere(current =>
              current.map(one => (one.id === id ? { id, feeling: next === feeling ? '' : next } : one)),
            )
          }
        />
      ) : null;
    })
  ) : (
    <View style={styles.calm}>
      <Text style={styles.calmText}>Nobody in front? Calm, curious, clear. Enjoy it for a moment.</Text>
    </View>
  );
  const grid = (
    <View
      style={styles.grid}
      onLayout={event => setGridWidth(Math.round(event.nativeEvent.layout.width))}
    >
      {gridWidth > 0 && (
        <>
          {parts
            .filter(part => part.role !== 'exile')
            .map(part => (
              <CheckInTile
                key={part.id}
                label={part.name}
                color={PART_ROLES[part.role].color}
                width={tileWidth}
                selected={part.id in seen}
                onPress={() => toggle(part.id)}
              >
                <AppIcon
                  value={part.icon}
                  size={31}
                />
              </CheckInTile>
            ))}
          <CheckInTile
            label="Someone new"
            color={PART_ROLES.unknown.color}
            width={tileWidth}
            onPress={() => meet()}
          >
            <Ionicons
              name="add"
              size={31}
              color={Colors.text.secondary}
            />
          </CheckInTile>
          <CheckInTile
            label="Just me"
            color={SELF_COLOR}
            width={tileWidth}
            selected={here.length === 0}
            onPress={() => setHere([])}
          >
            <Ionicons
              name="sunny"
              size={31}
              color={SELF_COLOR}
            />
          </CheckInTile>
        </>
      )}
    </View>
  );

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <CueScreenHeader
        title="Check-in"
        showBalance={false}
      />
      <View
        style={styles.fill}
        onLayout={onLayout}
      >
        {width === 0 ? null : short ? (
          <View style={styles.beside}>
            <View style={styles.half}>
              <ScrollView
                contentContainerStyle={styles.column}
                showsVerticalScrollIndicator={false}
              >
                {question}
                {feelings}
              </ScrollView>
            </View>
            <View style={styles.half}>
              <ScrollView contentContainerStyle={styles.column}>{grid}</ScrollView>
            </View>
          </View>
        ) : (
          <ScrollView
            style={styles.fill}
            contentContainerStyle={styles.content}
          >
            {question}
            {grid}
            {feelings}
          </ScrollView>
        )}
      </View>
      <View style={[styles.foot, { paddingBottom: (short ? 8 : 12) + insets.bottom }]}>
        <Button
          variant="primary"
          onPress={() => {
            markSeen(today, seen);
            setDone(true);
          }}
        >
          Done
        </Button>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  fill: { flex: 1, minHeight: 0, minWidth: 0 },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', padding: 20, paddingTop: 4, gap: 14 },
  beside: { flex: 1, flexDirection: 'row', gap: 20, paddingHorizontal: 20 },
  half: { flex: 1, flexBasis: 0, minWidth: 0 },
  column: { gap: 12, paddingBottom: 8 },
  question: { gap: 6 },
  title: { color: Colors.text.primary, fontSize: 24, lineHeight: 30, fontWeight: '700' },
  text: { color: PART_TEXT, fontSize: 16, lineHeight: 23 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  calm: {
    minHeight: 120,
    borderRadius: 16,
    backgroundColor: Colors.bg.card,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  calmText: { color: '#a0a0a0', fontSize: 15, lineHeight: 21, textAlign: 'center' },
  foot: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 10 },
});
