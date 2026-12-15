import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import type { BehaviorEntry } from '../types/behavior';
import { formatRestClock, getBehaviorRestSeconds } from '../utils/rest-timer-utils';

/** Small timer icon after a behaviour's name when logging it starts the rest timer. */
export function RestTimerMark({ behavior }: { behavior: Pick<BehaviorEntry, 'restTimer' | 'categoryId'> }) {
  const seconds = useBehaviorStore(s => getBehaviorRestSeconds(behavior, s.categories));
  if (!seconds) return null;
  return (
    <Ionicons
      name="timer-outline"
      size={13}
      color="#8cc8ff"
      accessibilityLabel={`Rest timer ${formatRestClock(seconds)} after each log`}
    />
  );
}
