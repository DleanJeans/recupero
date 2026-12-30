import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useNameTrackingStore } from '../store/name-tracking-store';
import type { NameSession } from '../types/name-tracking';
import { readNameSessions } from '../utils/name-tracking-sync';

/**
 * The last week's time by name. On the phone it holds names not matched yet too; anywhere else, the kept time of
 * matched chats. Undefined while loading.
 */
export function useNameSessions(): { sessions: NameSession[] | undefined; reload: () => void } {
  const chatTimes = useNameTrackingStore(state => state.chatTimes);
  const [read, setRead] = useState<{ sessions: NameSession[] | undefined }>();
  const reload = useCallback(() => {
    readNameSessions()
      .catch(() => undefined)
      .then(sessions => setRead({ sessions }));
  }, []);
  useEffect(() => {
    reload();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') reload();
    });
    return () => subscription.remove();
  }, [reload]);
  return { sessions: read && (read.sessions ?? chatTimes), reload };
}
