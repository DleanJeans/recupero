import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from '../../../components/app-icon';
import { Button } from '../../../components/button';
import { CueScreenHeader } from '../../../components/cues/cue-screen-header';
import { PartButtonLabel } from '../../../components/parts/part-button-label';
import { SafeAreaView } from '../../../components/safe-area-view';
import { Text } from '../../../components/text';
import { useJournalStore } from '../../../store/journal-store';
import { usePartsStore } from '../../../store/parts-store';
import { useSettingsStore } from '../../../store/settings-store';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { toDateString } from '../../../utils/date-utils';
import { getJournalPage } from '../../../utils/journal-utils';
import { PART_TEXT } from '../../../utils/part-styles';
import { appendToPage, formatPartsForJournal } from '../../../utils/part-utils';

interface CheckInDoneProps {
  /** Part id to what it feels. */
  seen: Record<string, string>;
}

/** What was noticed, and a way to keep it in today's journal. */
export function CheckInDone({ seen }: CheckInDoneProps) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const parts = usePartsStore(state => state.parts);
  const [written, setWritten] = useState(false);
  const here = parts.filter(part => part.id in seen);

  const addToJournal = () => {
    const date = toDateString(new Date(), useSettingsStore.getState().dayCutoffHour);
    const { pages, writePage } = useJournalStore.getState();
    writePage(date, appendToPage(getJournalPage(pages, date)?.text, formatPartsForJournal(parts, seen)));
    setWritten(true);
  };

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <CueScreenHeader
        title="Check-in"
        showBalance={false}
      />
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.content}
      >
        <Text style={styles.title}>{here.length ? 'Thanks for listening to them' : 'Just you right now'}</Text>
        <Text style={styles.text}>
          {here.length
            ? 'Who showed up is marked on your map for today. They don’t need anything else.'
            : 'Remember what this feels like. It’s what IFS means by Self.'}
        </Text>
        {here.map(part => (
          <View
            key={part.id}
            style={styles.card}
          >
            <AppIcon
              value={part.icon}
              size={28}
            />
            <View style={styles.names}>
              <Text style={styles.name}>{part.name}</Text>
              <Text style={styles.feeling}>
                {seen[part.id] ? `A part of me feels ${seen[part.id]}.` : 'It showed up.'}
              </Text>
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: 12 + insets.bottom }]}>
        <Button
          style={styles.half}
          disabled={written}
          onPress={addToJournal}
          accessibilityLabel={written ? 'In today’s Journal' : 'Add to Journal'}
        >
          <PartButtonLabel label={written ? 'In Journal' : 'Add to Journal'}>
            <Ionicons
              name={written ? 'checkmark' : 'book'}
              size={18}
              color={Colors.text.primary}
            />
          </PartButtonLabel>
        </Button>
        <Button
          variant="primary"
          style={styles.half}
          onPress={() => navigation.popTo('Parts')}
        >
          Done
        </Button>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  fill: { flex: 1 },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', padding: 20, paddingTop: 4, gap: 10 },
  title: { color: Colors.text.primary, fontSize: 24, lineHeight: 30, fontWeight: '700' },
  text: { color: PART_TEXT, fontSize: 16, lineHeight: 23, marginBottom: 6 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    borderRadius: 16,
    backgroundColor: Colors.bg.card,
    padding: 14,
  },
  names: { flex: 1, minWidth: 0 },
  name: { color: Colors.text.primary, fontSize: 16.5, lineHeight: 22, fontWeight: '700' },
  feeling: { color: '#bdbdbd', fontSize: 14.5, lineHeight: 20 },
  foot: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  half: { flex: 1, flexBasis: 0, paddingHorizontal: 8 },
});
