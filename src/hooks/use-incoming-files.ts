import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import { useEffect } from 'react';
import { Alert } from 'react-native';
import { canReceiveFromProd, subscribeToIncomingFiles } from '../../modules/dev-handoff';
import type { RootStackParamList } from '../types/navigation';
import { importFromFile } from '../utils/data-transfer';
import { navigateWhenReady } from '../utils/navigate-when-ready';
import { isImageFile } from '../utils/photo-file-utils';

/**
 * Files other apps open Recupero with. A shared picture asks whose it is. In the dev build, a backup sent by
 * prod/preview (or a JSON file opened with Recupero Dev) offers to import it.
 */
export function useIncomingFiles(
  storesReady: boolean,
  navigationRef: NavigationContainerRefWithCurrent<RootStackParamList>,
) {
  useEffect(() => {
    if (!storesReady) return;
    return subscribeToIncomingFiles(fileUri => {
      if (isImageFile(fileUri)) {
        navigateWhenReady(navigationRef, () => navigationRef.navigate('SharedPhoto', { uri: fileUri }));
        return;
      }
      if (!canReceiveFromProd()) return;
      Alert.alert('Import data from prod?', 'This replaces all data in Recupero Dev with the received backup.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Import',
          style: 'destructive',
          onPress: async () => {
            const result = await importFromFile(fileUri);
            Alert.alert(result.success ? 'Imported' : 'Error', result.message);
          },
        },
      ]);
    });
  }, [storesReady, navigationRef]);
}
