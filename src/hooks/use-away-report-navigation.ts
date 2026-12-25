import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import { useEffect } from 'react';
import { useAwayStore } from '../store/away-store';
import type { RootStackParamList } from '../types/navigation';

/** Opens the "While you were away" screen whenever a report is shown. */
export function useAwayReportNavigation(
  navigationRef: NavigationContainerRefWithCurrent<RootStackParamList>,
  navigatorReady: boolean,
) {
  const open = useAwayStore(s => s.open);
  useEffect(() => {
    if (!open || !navigatorReady || !navigationRef.isReady()) return;
    if (navigationRef.getCurrentRoute()?.name !== 'AwayReport') navigationRef.navigate('AwayReport');
  }, [navigationRef, navigatorReady, open]);
}
