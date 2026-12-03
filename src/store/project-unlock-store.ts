import { create } from 'zustand';

export interface ProjectUnlockNotice {
  id: string;
  projectId: string;
  nodeTitle: string;
  nodeEmoji?: string;
  projectName: string;
  /** Every node of the project is unlocked now. */
  projectComplete: boolean;
}

interface ProjectUnlockStore {
  notices: ProjectUnlockNotice[];
  /** Bumped on each unlock so the confetti fires. */
  burstKey: number;
  push: (notices: ProjectUnlockNotice[]) => void;
  dismiss: (id: string) => void;
}

/** Unlock banners waiting to be shown (first one on screen). Not persisted. */
export const useProjectUnlockStore = create<ProjectUnlockStore>(set => ({
  notices: [],
  burstKey: 0,
  push: notices =>
    set(state =>
      notices.length === 0
        ? state
        : { notices: [...state.notices, ...notices].slice(-6), burstKey: state.burstKey + 1 },
    ),
  dismiss: id => set(state => ({ notices: state.notices.filter(notice => notice.id !== id) })),
}));
