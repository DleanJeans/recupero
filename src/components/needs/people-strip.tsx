import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { usePersonLabel } from '../../hooks/use-person-labels';
import { useTick } from '../../hooks/use-tick';
import { usePeopleStore } from '../../store/people-store';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import {
  formatDaysSince,
  getContactTone,
  getDaysSince,
  getLastContactTs,
  sortPeopleByContact,
} from '../../utils/people-utils';
import { formatClockDuration } from '../../utils/time-utils';
import { AppIcon } from '../app-icon';
import { Text } from '../text';
import { CONTACT_TONE_COLORS } from './contact-tone-colors';
import { PeopleAutoLog } from './people-auto-log';

interface PeopleStripProps {
  now: number;
}

/** Social need: everyone you keep in touch with and how long since you last did. */
export function PeopleStrip({ now }: PeopleStripProps) {
  const people = usePeopleStore(state => state.people);
  const living = useMemo(() => people.filter(person => !person.deceased), [people]);
  const labelOf = usePersonLabel();
  const contacts = usePeopleStore(state => state.contacts);
  const contactTimer = usePeopleStore(state => state.contactTimer);
  const tickNow = useTick(contactTimer != null);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  return (
    <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {sortPeopleByContact(living, contacts).map(person => {
          const last = getLastContactTs(person.id, contacts);
          const days = last == null ? undefined : getDaysSince(last, now);
          const color = CONTACT_TONE_COLORS[getContactTone(days, person.nudgeDays)];
          return (
            <Pressable
              key={person.id}
              style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
              onPress={() => navigation.navigate('Person', { personId: person.id })}
              accessibilityRole="button"
              accessibilityLabel={`${labelOf(person)}, last contact ${formatDaysSince(days)}`}
            >
              <AppIcon
                value={person.emoji}
                size={24}
                boxSize={32}
                imageRadius={16}
              />
              <Text
                style={styles.name}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {labelOf(person)}
              </Text>
              <Text
                style={[styles.days, { color }]}
                numberOfLines={1}
              >
                {contactTimer?.personId === person.id
                  ? `⏱ ${formatClockDuration(tickNow - contactTimer.startTs)}`
                  : formatDaysSince(days)}
              </Text>
            </Pressable>
          );
        })}
        <Pressable
          style={({ pressed }) => [styles.chip, styles.addChip, pressed && styles.pressed]}
          onPress={() => navigation.navigate('Person')}
          accessibilityRole="button"
          accessibilityLabel="Add a person"
        >
          <Text style={styles.emoji}>＋</Text>
          <Text
            style={styles.name}
            numberOfLines={1}
          >
            Add
          </Text>
        </Pressable>
      </ScrollView>
      {people.length === 0 ? (
        <View>
          <Text style={styles.hint}>
            Add people to see how long since you last talked, and to keep their birthday, phone, address and likes.
          </Text>
        </View>
      ) : null}
      <PeopleAutoLog />
    </>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8, paddingVertical: 4 },
  chip: {
    width: 78,
    alignItems: 'center',
    gap: 2,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 12,
    backgroundColor: Colors.bg.card,
    borderWidth: 1,
    borderColor: Colors.border.default,
  },
  addChip: { borderStyle: 'dashed', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  emoji: { fontSize: 24 },
  name: { color: Colors.text.primary, fontSize: 13, fontWeight: '600', maxWidth: 66 },
  days: { fontSize: 11, fontWeight: '600' },
  hint: { color: Colors.text.muted, fontSize: 12, lineHeight: 17 },
});
