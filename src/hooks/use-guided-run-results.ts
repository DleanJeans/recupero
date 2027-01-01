import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import type { RootStackParamList } from '../types/navigation';
import { canRunRoutines, collectRunResult } from '../utils/guided-run';

/** Logs a guided routine run that ended while the app was away, and shows its summary. */
export function useGuidedRunResults(
  ready: boolean,
  navigationRef: NavigationContainerRefWithCurrent<RootStackParamList>,
) {
  useEffect(() => {
    if (!ready || !canRunRoutines) return;
    const collect = () => {
      const routineId = collectRunResult();
      if (routineId && navigationRef.isReady()) navigationRef.navigate('GuidedRoutine', { routineId });
    };
    collect();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') collect();
    });
    return () => subscription.remove();
  }, [ready, navigationRef]);
}
