import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useJournalNameOf } from '../../hooks/use-journal-name-of';
import { useJournalStore } from '../../store/journal-store';
import { useSettingsStore } from '../../store/settings-store';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { describeDay, formatDateDisplay } from '../../utils/date-utils';
import { getPersonMentions } from '../../utils/journal-utils';
import { Text } from '../text';

const SHOWN = 5;

interface PersonJournalMentionsProps {
  personId: string;
  /** Closes the person's dialog before a page opens. */
  onOpen: () => void;
}

/** Days this person is linked in the journal, newest first. Shows nothing without any, or while the journal is hidden. */
export function PersonJournalMentions({ personId, onOpen }: PersonJournalMentionsProps) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const pages = useJournalStore(state => state.pages);
  const hidden = useSettingsStore(state => state.hidePrivate);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const nameOf = useJournalNameOf();
  const mentions = useMemo(() => getPersonMentions(pages, personId, nameOf), [pages, personId, nameOf]);
  if (hidden || mentions.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{`IN YOUR JOURNAL · ${mentions.length}`}</Text>
      {mentions.slice(0, SHOWN).map((mention, index) => (
        <Pressable
          key={`${mention.date}-${index}`}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          onPress={() => {
            onOpen();
            navigation.navigate('Journal', { date: mention.date });
          }}
          accessibilityRole="button"
        >
          <Text style={styles.date}>
            {`${describeDay(mention.date, dayCutoffHour)} · ${formatDateDisplay(mention.date).replace(/, \d{4}$/, '')}`}
          </Text>
          <Text
            style={styles.snippet}
            numberOfLines={2}
          >
            {mention.snippet}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { color: Colors.text.muted, fontSize: 12, fontWeight: '600' },
  row: { backgroundColor: Colors.bg.input, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, gap: 2 },
  pressed: { opacity: 0.7 },
  date: { color: Colors.text.secondary, fontSize: 12, fontWeight: '600' },
  snippet: { color: Colors.text.muted, fontSize: 13, lineHeight: 18 },
});
