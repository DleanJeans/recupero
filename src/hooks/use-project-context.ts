import { useMemo } from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import { useChecklistsStore } from '../store/checklists-store';
import { useSettingsStore } from '../store/settings-store';
import type { ProjectContext } from '../utils/project-utils';

/** Everything node conditions read, from the stores. `now` is when the data last changed. */
export function useProjectContext(): ProjectContext {
  const behaviors = useBehaviorStore(s => s.behaviors);
  const categories = useBehaviorStore(s => s.categories);
  const tasks = useBehaviorStore(s => s.tasks);
  const checklists = useChecklistsStore(s => s.checklists);
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  return useMemo(
    () => ({ behaviors, categories, tasks, checklists, dayCutoffHour, now: Date.now() }),
    [behaviors, categories, tasks, checklists, dayCutoffHour],
  );
}
