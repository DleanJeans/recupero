import { useMemo } from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import { useScreenUiStore } from '../store/screen-ui-store';
import { useSettingsStore } from '../store/settings-store';
import {
  DEFAULT_PROJECT_TIME,
  getProjectBehaviorChoices,
  getProjectPieces,
  getProjects,
  getProjectTimeSpan,
} from '../utils/project-time-utils';
import { useMinuteTick } from './use-minute-tick';

/** What the Project time screens share: the behaviors that count, their projects and time, and the dates shown. */
export function useProjectTime() {
  const now = useMinuteTick();
  const allBehaviors = useBehaviorStore(state => state.behaviors);
  const settings = useSettingsStore(state => state.projectTime) ?? DEFAULT_PROJECT_TIME;
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const hour12 = useSettingsStore(state => state.timeFormat === '12h');
  const range = useScreenUiStore(state => state.projectTimeRange);
  const offset = useScreenUiStore(state => state.projectTimeOffset);

  const choices = useMemo(() => getProjectBehaviorChoices(allBehaviors, settings), [allBehaviors, settings]);
  const behaviors = useMemo(() => choices.filter(choice => choice.on).map(choice => choice.behavior), [choices]);
  const projects = useMemo(() => getProjects(behaviors, settings), [behaviors, settings]);
  const pieces = useMemo(() => getProjectPieces(behaviors, settings), [behaviors, settings]);
  const firstTs = useMemo(
    () => (pieces.length > 0 ? pieces.reduce((first, piece) => Math.min(first, piece.start), Infinity) : undefined),
    [pieces],
  );
  const span = useMemo(
    () => getProjectTimeSpan(range, offset, now, firstTs, dayCutoffHour, hour12),
    [range, offset, now, firstTs, dayCutoffHour, hour12],
  );
  return { choices, behaviors, projects, pieces, firstTs, span, dayCutoffHour, hour12 };
}
