import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { CueSectionLabel } from '../../../components/cues/cue-section-label';
import { Text } from '../../../components/text';
import { useJournalNameOf } from '../../../hooks/use-journal-name-of';
import { usePersonLabel } from '../../../hooks/use-person-labels';
import { useJournalStore } from '../../../store/journal-store';
import { usePeopleStore } from '../../../store/people-store';
import { useSettingsStore } from '../../../store/settings-store';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { describeDay } from '../../../utils/date-utils';
import { getLatestPeopleMentions } from '../../../utils/social-utils';

const SHOWN = 5;

/** The latest journal lines that link to someone. Shows nothing without any, or while the journal is hidden. */
export function JournalPeopleMentions() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const pages = useJournalStore(state => state.pages);
  const people = usePeopleStore(state => state.people);
  const hidden = useSettingsStore(state => state.hidePrivate);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const nameOf = useJournalNameOf();
  const labelOf = usePersonLabel();
  const mentions = useMemo(() => getLatestPeopleMentions(pages, people, SHOWN, nameOf), [pages, people, nameOf]);
  if (hidden || mentions.length === 0) return null;
  return (
    <View style={styles.section}>
      <CueSectionLabel>In your journal</CueSectionLabel>
      {mentions.map(({ person, date, snippet }, index) => (
        <Pressable
          key={`${person.id}-${date}-${index}`}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          onPress={() => navigation.navigate('Journal', { date })}
          accessibilityRole="button"
          accessibilityLabel={`${labelOf(person)}, ${describeDay(date, dayCutoffHour)}: ${snippet}`}
        >
          <AppIcon
            value={person.emoji}
            size={20}
            boxSize={28}
            imageRadius={14}
          />
          <Text
            style={styles.snippet}
            numberOfLines={2}
          >
            {snippet}
          </Text>
          <Text
            style={styles.date}
            numberOfLines={1}
          >
            {describeDay(date, dayCutoffHour)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    backgroundColor: Colors.bg.card,
  },
  pressed: { opacity: 0.6 },
  snippet: { flex: 1, minWidth: 0, color: Colors.text.secondary, fontSize: 13, lineHeight: 18 },
  date: { flexShrink: 0, color: Colors.text.muted, fontSize: 12 },
});
