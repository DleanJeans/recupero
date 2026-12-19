import { useMemo } from 'react';
import { useBehaviorStore } from '../store/behavior-store';
import { useMeasurementsStore } from '../store/measurements-store';
import { DEFAULT_RECOVERY_HOURS, hasMuscleTracking, type RecoveryContext } from '../utils/muscle-utils';

/** Workouts and Body settings for measurement readiness, kept up to date. `active` once any workout has muscles. */
export function useRecoveryContext(): { ctx: RecoveryContext; active: boolean } {
  const behaviors = useBehaviorStore(state => state.behaviors);
  const categories = useBehaviorStore(state => state.categories);
  const muscleOverrides = useMeasurementsStore(state => state.muscleOverrides);
  const waitHours = useMeasurementsStore(state => state.waitHours);
  const recoveryHours = useMeasurementsStore(state => state.recoveryHours);
  return useMemo(() => {
    const ctx: RecoveryContext = {
      behaviors,
      categories,
      muscleOverrides: muscleOverrides ?? {},
      waitHours: waitHours ?? {},
      defaultHours: recoveryHours ?? DEFAULT_RECOVERY_HOURS,
    };
    return { ctx, active: hasMuscleTracking(ctx) };
  }, [behaviors, categories, muscleOverrides, waitHours, recoveryHours]);
}
