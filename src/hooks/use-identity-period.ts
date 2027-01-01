import { useMemo } from 'react';
import { useScreenUiStore } from '../store/screen-ui-store';
import { useSettingsStore } from '../store/settings-store';
import type { IdentityVote } from '../types/identity';
import { getPeriodStrength, type PeriodStrength } from '../utils/identity-period-utils';
import { useTodayStr } from './use-today-str';

/** Works out the strength of some votes over the period picked on the Identity screens. Null for all time. */
export function useIdentityStrength(): (votes: readonly IdentityVote[]) => PeriodStrength | null {
  const period = useScreenUiStore(state => state.identityPeriod);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const today = useTodayStr();
  return useMemo(
    () => (votes: readonly IdentityVote[]) => getPeriodStrength(votes, period, today, dayCutoffHour),
    [period, today, dayCutoffHour],
  );
}
