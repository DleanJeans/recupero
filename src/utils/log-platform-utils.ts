import type { LogEntry, LogSource } from '../types/behavior';
import { getLogSources } from './log-overlap-utils';

/** Where an automatic log's time was counted, one icon each. */
export type LogPlatform = 'android' | 'mac' | 'website';

const PLATFORM_OF: Partial<Record<LogSource, LogPlatform>> = {
  'app-usage': 'android',
  'mac-app': 'mac',
  'site-visit': 'website',
  'browser-visit': 'website',
};

const ORDER: LogPlatform[] = ['android', 'mac', 'website'];

export const PLATFORM_LABELS: Record<LogPlatform, string> = {
  android: 'Counted in the Android app',
  mac: 'Counted in the Mac app',
  website: 'Counted on the website',
};

/** The platforms to show on a log, each once. Empty for logs made by hand, at a place, etc. */
export function getLogPlatforms(log: Pick<LogEntry, 'source' | 'sources'>): LogPlatform[] {
  const found = new Set(getLogSources(log).map(source => PLATFORM_OF[source]));
  return ORDER.filter(platform => found.has(platform));
}
