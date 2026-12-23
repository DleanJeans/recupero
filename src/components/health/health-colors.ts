import type { HealthBarId } from '../../types/health-bar';
import { Colors } from '../../utils/colors';
import type { HealthTone } from '../../utils/health-bar-utils';

export const HEALTH_TONE_COLORS: Record<HealthTone, string> = {
  good: Colors.type.desirable,
  low: Colors.type.neutral,
  critical: Colors.type.undesirable,
};

/** Line colours on the health chart. */
export const HEALTH_LINE_COLORS: Record<HealthBarId, string> = { mind: '#c792ea', body: '#38bdf8' };
