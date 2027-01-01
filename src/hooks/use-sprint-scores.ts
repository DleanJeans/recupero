import { useMemo } from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import type { BehaviorEntry } from '../types/behavior';
import { getSprintCountField, getSprintScores } from '../utils/sprint-utils';

/** The field the 2-minute timer counts in for a behaviour, and its best and last scores. */
export function useSprintScores(behavior: BehaviorEntry) {
  const categories = useBehaviorStore(s => s.categories);
  const countField = useMemo(() => getSprintCountField(behavior, categories), [behavior, categories]);
  const scores = useMemo(() => getSprintScores(behavior.logs, countField?.key), [behavior.logs, countField?.key]);
  return { countField, scores };
}
