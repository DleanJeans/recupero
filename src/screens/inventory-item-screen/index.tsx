import { Ionicons } from '@expo/vector-icons';
import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/button';
import { CueScreenHeader } from '../../components/cues/cue-screen-header';
import { CountSheet } from '../../components/inventory/count-sheet';
import { InventoryItemDetail } from '../../components/inventory/inventory-item-detail';
import { InventoryItemForm } from '../../components/inventory/inventory-item-form';
import { RestockSheet } from '../../components/inventory/restock-sheet';
import { SafeAreaView } from '../../components/safe-area-view';
import { Text } from '../../components/text';
import { UndoToast } from '../../components/undo-toast';
import { useInventoryStock } from '../../hooks/use-inventory-stock';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { NARROW_CONTENT_MAX } from '../../utils/wide-layout-utils';

/** One inventory item. */
export function InventoryItemScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList, 'InventoryItem'>>();
  const { params } = useRoute<RouteProp<RootStackParamList, 'InventoryItem'>>();
  const insets = useSafeAreaInsets();
  const stock = useInventoryStock().find(({ item }) => item.id === params.itemId);
  const [sheet, setSheet] = useState<'restock' | 'count' | 'edit'>();

  // Opened from the Buy task: show the restock sheet once
  useEffect(() => {
    if (!params.restock) return;
    setSheet('restock');
    navigation.setParams({ restock: undefined });
  }, [params.restock, navigation]);

  const close = () => setSheet(undefined);
  const leave = () => (navigation.canGoBack() ? navigation.goBack() : navigation.replace('Inventory'));

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <CueScreenHeader
        title={stock?.item.name ?? 'Inventory'}
        right={
          stock && (
            <Button
              variant="icon"
              onPress={() => setSheet('edit')}
              accessibilityLabel="Edit item"
            >
              <Ionicons
                name="create-outline"
                size={22}
                color={Colors.text.secondary}
              />
            </Button>
          )
        }
      />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 96 + insets.bottom }]}>
        {stock ? (
          <InventoryItemDetail
            stock={stock}
            onRestock={() => setSheet('restock')}
            onCount={() => setSheet('count')}
          />
        ) : (
          <Text style={styles.empty}>This item was deleted.</Text>
        )}
      </ScrollView>
      <UndoToast />
      {stock && sheet === 'restock' && (
        <RestockSheet
          stock={stock}
          onClose={close}
        />
      )}
      {stock && sheet === 'count' && (
        <CountSheet
          stock={stock}
          onClose={close}
        />
      )}
      {stock && sheet === 'edit' && (
        <InventoryItemForm
          item={stock.item}
          onClose={close}
          onDeleted={leave}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  content: { paddingHorizontal: 16, paddingTop: 4, width: '100%', maxWidth: NARROW_CONTENT_MAX, alignSelf: 'center' },
  empty: { color: Colors.text.muted, fontSize: 14, textAlign: 'center', paddingVertical: 40 },
});
