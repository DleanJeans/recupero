import type { ReactNode } from 'react';
import { useTick } from '../../../hooks/use-tick';
import type { CravingLog } from '../../../types/craving';
import { getRideElapsedMs } from '../../../utils/craving-utils';
import { formatStopwatchDuration } from '../../../utils/stopwatch-utils';

interface Props {
  craving: CravingLog;
  /** Draws the row with the "Riding out · 1:23" line. */
  children: (detail: string) => ReactNode;
}

/** Ticks the ride-out stopwatch each second by itself, so only its row redraws instead of the whole Cravings screen. */
export function RidingOutDetail({ craving, children }: Props) {
  const now = useTick(craving.endedAt == null);
  return children(`Riding out · ${formatStopwatchDuration(getRideElapsedMs(craving, now))}`);
}
