import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { usePlaceVisitList } from '../../../hooks/use-place-visit-list';
import { Colors } from '../../../utils/colors';
import { answerPlaceVisit } from '../../../utils/place-visit-sync';
import type { PlaceVisitStatus } from '../../../utils/place-visit-utils';
import { formatDuration, formatTime } from '../../../utils/time-utils';

const ASKING: PlaceVisitStatus[] = ['asking'];

/** "Log Gaming Cafe?" for each finished stay that needs a yes, until it is answered. */
export function PlaceVisitAskCards() {
  const { entries } = usePlaceVisitList(ASKING);
  return entries.map(({ visit, behavior, place }) => {
    const leftAt = visit.leftAt ?? visit.enteredAt;
    return (
      <View
        key={visit.id}
        style={styles.card}
      >
        <View style={styles.row}>
          <BehaviorIcon
            behavior={behavior}
            size={22}
          />
          <View style={styles.texts}>
            <Text
              style={styles.title}
              numberOfLines={1}
            >
              Log {behavior.name}?
            </Text>
            <Text style={styles.detail}>
              {place.name}, {formatTime(visit.enteredAt)} to {formatTime(leftAt)},{' '}
              {formatDuration(leftAt - visit.enteredAt)}
            </Text>
          </View>
        </View>
        <View style={styles.row}>
          <Button
            style={styles.button}
            onPress={() => void answerPlaceVisit(visit.id, 'skip')}
          >
            Don't log
          </Button>
          <Button
            variant="primary"
            style={styles.button}
            onPress={() => void answerPlaceVisit(visit.id, 'log')}
          >
            Log it
          </Button>
        </View>
      </View>
    );
  });
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border.dim,
    backgroundColor: Colors.bg.card,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  texts: { flex: 1, minWidth: 0 },
  title: { color: Colors.text.primary, fontSize: 15, fontWeight: '700' },
  detail: { color: Colors.text.light, fontSize: 13 },
  button: { flex: 1 },
});
