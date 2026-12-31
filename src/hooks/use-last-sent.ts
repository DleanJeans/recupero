import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { SentMark } from '../types/name-tracking';
import { readLastSent } from '../utils/name-tracking-sync';

/** The last message noticed being sent, read again whenever the app comes to the front. */
export function useLastSent(): SentMark | undefined {
  const [last, setLast] = useState<SentMark>();
  useEffect(() => {
    const read = () =>
      readLastSent()
        .then(setLast)
        .catch(() => undefined);
    read();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') read();
    });
    return () => subscription.remove();
  }, []);
  return last;
}
