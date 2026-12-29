import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useNewApkStore } from '../store/new-apk-store';

/** Whether a newer APK is out, looked up when a badge shows up and when the app comes back to the foreground. */
export function useNewApk(): boolean {
  const available = useNewApkStore(state => state.release != null);
  const check = useNewApkStore(state => state.check);
  useEffect(() => {
    check();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, [check]);
  return available;
}
