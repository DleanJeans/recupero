import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useBehaviorStore } from '../store/behavior-store';
import { useChecklistsStore } from '../store/checklists-store';
import { type ProjectUnlockNotice, useProjectUnlockStore } from '../store/project-unlock-store';
import { useProjectsStore } from '../store/projects-store';
import { useSettingsStore } from '../store/settings-store';
import { scheduleIdleCallback } from '../utils/idle-callback-utils';
import { findNewUnlocks } from '../utils/project-utils';

/** Unlocks project nodes whose condition is met, whenever logs, tasks or checklists change or the app comes back.
 *  Each unlock shows a banner and fires the confetti. Mounted once in App. */
export function useProjectUnlocks(storesReady: boolean) {
  const projects = useProjectsStore(s => s.projects);
  const behaviors = useBehaviorStore(s => s.behaviors);
  const categories = useBehaviorStore(s => s.categories);
  const tasks = useBehaviorStore(s => s.tasks);
  const checklists = useChecklistsStore(s => s.checklists);
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  const [wakeKey, setWakeKey] = useState(0);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') setWakeKey(key => key + 1);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!storesReady || projects.length === 0) return;
    return scheduleIdleCallback(() => {
      const now = Date.now();
      const context = { behaviors, categories, tasks, checklists, dayCutoffHour, now };
      const notices: ProjectUnlockNotice[] = [];
      const store = useProjectsStore.getState();
      for (const project of store.projects) {
        const ids = findNewUnlocks(project, context);
        if (ids.length === 0) continue;
        store.unlockNodes(project.id, ids, now);
        const complete = project.nodes.every(node => node.unlockedAt != null || ids.includes(node.id));
        for (const id of ids) {
          const node = project.nodes.find(candidate => candidate.id === id);
          if (!node) continue;
          notices.push({
            id: `${project.id}:${id}`,
            projectId: project.id,
            nodeTitle: node.title,
            nodeEmoji: node.emoji,
            projectName: project.name,
            projectComplete: complete && id === ids[ids.length - 1],
          });
        }
      }
      useProjectUnlockStore.getState().push(notices);
    });
  }, [storesReady, projects, behaviors, categories, tasks, checklists, dayCutoffHour, wakeKey]);
}
