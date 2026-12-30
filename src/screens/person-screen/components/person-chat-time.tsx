import React from 'react';
import { StyleSheet } from 'react-native';
import { Text } from '../../../components/text';
import { useMinuteTick } from '../../../hooks/use-minute-tick';
import { useNameTrackingStore } from '../../../store/name-tracking-store';
import { usePeopleStore } from '../../../store/people-store';
import { useSettingsStore } from '../../../store/settings-store';
import { Colors } from '../../../utils/colors';
import { getDayStartTimestamp, getWeekStart, toDateString } from '../../../utils/date-utils';
import { getPersonChatMs } from '../../../utils/name-tracking-utils';
import { formatSessionLength } from '../../../utils/time-utils';

/** Time in WhatsApp and Messenger chats with them, today and this week. Nothing without any this week. */
export function PersonChatTime({ personId }: { personId: string }) {
  const times = useNameTrackingStore(state => state.chatTimes);
  const links = useNameTrackingStore(state => state.links);
  const people = usePeopleStore(state => state.people);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const now = useMinuteTick();
  const today = toDateString(new Date(now), dayCutoffHour);
  const since = (day: string) =>
    getPersonChatMs(personId, times, links, people, getDayStartTimestamp(day, dayCutoffHour), now);
  const week = since(getWeekStart(today));
  if (week === 0) return null;
  const day = since(today);
  return (
    <Text style={styles.text}>
      {`💬 Chatting: ${day > 0 ? `${formatSessionLength(day)} today · ` : ''}${formatSessionLength(week)} this week`}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { color: Colors.text.secondary, fontSize: 13 },
});
