import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useCuesStore } from '../../store/cues-store';
import { useSunlightStore } from '../../store/sunlight-store';
import { Colors } from '../../utils/colors';
import { formatTime } from '../../utils/time-utils';
import { InfoTip } from '../info-tip';
import { Text } from '../text';
import { SUNLIGHT_COLOR } from './sunlight-bar-row';

interface SunlightAlreadyOutsideCardProps {
  /** Indoor places you're inside now; the card is hidden when there are none and it isn't on. */
  insidePlaceIds: string[];
}

/**
 * Outside Mode only: you're standing outside but still inside a place's exit radius, so Sunlight counts you as
 * indoors. "Already outside" counts you as out right away; "Stop" ends it.
 */
export function SunlightAlreadyOutsideCard({ insidePlaceIds }: SunlightAlreadyOutsideCardProps) {
  const alreadyOutside = useSunlightStore(state => state.alreadyOutside);
  const start = useSunlightStore(state => state.startAlreadyOutside);
  const stop = useSunlightStore(state => state.stopAlreadyOutside);
  const placeName = useCuesStore(state => state.places.find(place => place.id === insidePlaceIds[0])?.name);

  if (!alreadyOutside && insidePlaceIds.length === 0) return null;

  const info = alreadyOutside
    ? 'Counting stays on while you are near the place and stops when you walk back inside its arrival radius.'
    : `You're still inside ${placeName ?? 'a saved place'}'s exit radius, so Sunlight counts you as indoors. Standing outside about to move? Start counting now.`;

  return (
    <View style={styles.card}>
      <InfoTip
        text={info}
        label="About Already outside"
      >
        <Pressable
          style={({ pressed }) => [styles.chip, !alreadyOutside && styles.chipPrimary, pressed && styles.pressed]}
          onPress={() => (alreadyOutside ? stop() : start(insidePlaceIds))}
          accessibilityRole="button"
        >
          <Ionicons
            name={alreadyOutside ? 'stop' : 'sunny'}
            size={13}
            color={alreadyOutside ? Colors.text.primary : '#1a1300'}
          />
          <Text style={[styles.chipText, !alreadyOutside && styles.chipTextPrimary]}>
            {alreadyOutside ? 'Stop' : 'Already outside'}
          </Text>
        </Pressable>
        {alreadyOutside && <Text style={styles.title}>{`Outside since ${formatTime(alreadyOutside.since)}`}</Text>}
      </InfoTip>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bg.input,
    borderRadius: 12,
    padding: 12,
  },
  title: {
    color: Colors.text.secondary,
    fontSize: 13,
    fontWeight: '700',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.text.faint,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipPrimary: {
    backgroundColor: SUNLIGHT_COLOR,
    borderColor: SUNLIGHT_COLOR,
  },
  chipText: {
    color: Colors.text.primary,
    fontSize: 13,
  },
  chipTextPrimary: {
    color: '#1a1300',
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.7,
  },
});
