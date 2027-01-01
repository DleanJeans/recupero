import { useEffect } from 'react';
import { startMacUsageSync } from '../utils/mac-usage-sync';

/** Logs time from the Recupero Mac app while someone is signed in to cloud sync. */
export function useMacUsage(enabled: boolean) {
  useEffect(() => (enabled ? startMacUsageSync() : undefined), [enabled]);
}
