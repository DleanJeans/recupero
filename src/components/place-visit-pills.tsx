import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { usePlaceVisitList } from '../hooks/use-place-visit-list';
import { Colors } from '../utils/colors';
import { answerPlaceVisit, endPlaceVisit } from '../utils/place-visit-sync';
import { getPlaceVisitHint, type PlaceVisitStatus } from '../utils/place-visit-utils';
import { formatStopwatchDuration } from '../utils/stopwatch-utils';
import { formatTime } from '../utils/time-utils';
import { BehaviorIcon } from './behavior-icon';
import { Text } from './text';

const ONGOING: PlaceVisitStatus[] = ['waiting', 'counting', 'away'];

/** A pill for each stay that is going to be logged by itself: grey until the minimum stay, then green and counting. */
export function PlaceVisitPills() {
  const { entries, now } = usePlaceVisitList(ONGOING);
  return entries.map(({ visit, behavior, config, place, status }) => {
    // Under the minimum stay nothing is logged yet, also while stepping out.
    const quiet = (visit.leftAt ?? now) - visit.enteredAt < config.minStayMin * 60_000;
    const color = quiet ? Colors.text.secondary : Colors.typeText.desirable;
    const elapsed = quiet ? undefined : formatStopwatchDuration(now - visit.enteredAt);
    const hint = getPlaceVisitHint(visit, config, place.name, status, now);
    const handlePress = () =>
      Alert.alert(behavior.name, `${place.name}, since ${formatTime(visit.enteredAt)}`, [
        { text: 'Not this time', style: 'destructive', onPress: () => void answerPlaceVisit(visit.id, 'skip') },
        { text: 'End now', onPress: () => endPlaceVisit(visit.id) },
        { text: 'Keep going', style: 'cancel' },
      ]);
    return (
      <View
        key={visit.id}
        style={styles.wrap}
        pointerEvents="box-none"
      >
        <Pressable
          style={({ pressed }) => [styles.pill, quiet && styles.pillQuiet, pressed && styles.pressed]}
          onPress={handlePress}
          accessibilityRole="button"
          accessibilityLabel={`${behavior.name}${elapsed ? `, ${elapsed}` : ''}, ${hint}`}
          accessibilityHint="End or skip this log"
        >
          <View style={styles.row}>
            <View style={styles.iconCircle}>
              <BehaviorIcon
                behavior={behavior}
                size={14}
              />
            </View>
            <Text
              style={[styles.name, { color }]}
              numberOfLines={1}
            >
              {behavior.name}
            </Text>
            {elapsed && (
              <Text
                style={[styles.time, { color }]}
                numberOfLines={1}
              >
                {elapsed}
              </Text>
            )}
          </View>
          <View style={styles.hintRow}>
            <Ionicons
              name="location-outline"
              size={13}
              color={color}
            />
            <Text
              style={[styles.hint, { color }]}
              numberOfLines={1}
            >
              {hint}
            </Text>
          </View>
        </Pressable>
      </View>
    );
  });
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  pill: {
    minWidth: 240,
    maxWidth: '86%',
    gap: 3,
    borderRadius: 18,
    paddingLeft: 8,
    paddingRight: 14,
    paddingVertical: 7,
    backgroundColor: Colors.typeBtn.desirable,
  },
  pillQuiet: { backgroundColor: Colors.bg.elevated },
  pressed: { opacity: 0.8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  iconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  name: { flexGrow: 1, flexShrink: 1, fontSize: 13, fontWeight: '600' },
  time: {
    flexShrink: 0,
    minWidth: 34,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  hintRow: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 31 },
  hint: { flexShrink: 1, fontSize: 12, fontWeight: '500' },
});
