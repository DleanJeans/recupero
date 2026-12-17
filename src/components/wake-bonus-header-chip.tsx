import React from 'react';
import { useWakeBonusAt } from '../hooks/use-wake-bonus-now';
import { WakeBonusChip } from './wake-bonus-chip';

/** Routines header: the bonus right now. Nothing when it's off or no sleep was logged in the last 48h. */
export function WakeBonusHeaderChip() {
  const state = useWakeBonusAt();
  if (!state) return null;
  return <WakeBonusChip multiplier={state.multiplier} />;
}
