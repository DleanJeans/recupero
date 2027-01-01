import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { AppUsage } from '../../modules/app-usage';
import type { GuidedRunState } from '../types/guided-routine';
import { parseRunState } from '../utils/guided-routine-utils';
import { canRunRoutines, collectRunResult } from '../utils/guided-run';

const POLL_MS = 1000;

/** The run going on, read once a second while the screen is open. Also picks up its result once it ends. */
export function useGuidedRun(): { run: GuidedRunState | null; now: number; refresh: () => void } {
  const read = () => parseRunState(AppUsage?.getRoutineRun?.());
  const [state, setState] = useState(() => ({ run: read(), now: Date.now() }));

  const refresh = useCallback(() => {
    const run = parseRunState(AppUsage?.getRoutineRun?.());
    if (!run) collectRunResult();
    setState({ run, now: Date.now() });
  }, []);

  useEffect(() => {
    if (!canRunRoutines) return;
    refresh();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') refresh();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  return { ...state, refresh };
}
