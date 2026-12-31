import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/button';
import { CountSheet } from '../../components/inventory/count-sheet';
import { InventoryItemDetail } from '../../components/inventory/inventory-item-detail';
import { InventoryItemForm } from '../../components/inventory/inventory-item-form';
import { InventoryRow } from '../../components/inventory/inventory-row';
import { RestockSheet } from '../../components/inventory/restock-sheet';
import { PillTabs } from '../../components/pill-tabs';
import { SafeAreaView } from '../../components/safe-area-view';
import { TabHeader } from '../../components/tab-header';
import { Text } from '../../components/text';
import { UndoToast } from '../../components/undo-toast';
import { useInventoryStock } from '../../hooks/use-inventory-stock';
import { useMeasuredWidth } from '../../hooks/use-wide-layout';
import { useScreenUiStore } from '../../store/screen-ui-store';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { ALL_PLACES, getInventoryPlaces, groupStocks } from '../../utils/inventory-utils';

/** Content width from which the item opens beside the list. */
const TWO_PANE_MIN = 840;
const LIST_PANE_WIDTH = 450;

type Sheet = { kind: 'restock' | 'count' | 'edit'; itemId: string } | { kind: 'add' };

/** Everything kept at home, soonest to run out first. */
export function InventoryScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const stocks = useInventoryStock();
  const [width, onLayout] = useMeasuredWidth();
  const place = useScreenUiStore(state => state.inventoryPlace);
  const setPlace = useScreenUiStore(state => state.setInventoryPlace);
  const [openId, setOpenId] = useState<string>();
  const [sheet, setSheet] = useState<Sheet>();
  const twoPane = width >= TWO_PANE_MIN;

  const places = getInventoryPlaces(stocks.map(({ item }) => item));
  // The filtered place can go away with its last item
  const shownPlace = places.includes(place) ? place : ALL_PLACES;
  const shown = stocks.filter(({ item }) => shownPlace === ALL_PLACES || item.place === shownPlace);
  const open = twoPane ? (shown.find(({ item }) => item.id === openId) ?? shown[0]) : undefined;
  const sheetStock = sheet && sheet.kind !== 'add' ? stocks.find(({ item }) => item.id === sheet.itemId) : undefined;
  const close = () => setSheet(undefined);
  const openItem = (itemId: string) => (twoPane ? setOpenId(itemId) : navigation.navigate('InventoryItem', { itemId }));
  const bottom = { paddingBottom: 96 + insets.bottom };

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <TabHeader
        title="Inventory"
        actions={
          <Button
            variant="icon"
            onPress={() => setSheet({ kind: 'add' })}
            accessibilityLabel="Add item"
          >
            <Ionicons
              name="add"
              size={26}
              color={Colors.text.primary}
            />
          </Button>
        }
      />
      {places.length > 1 && (
        <PillTabs
          options={[ALL_PLACES, ...places].map(value => ({ value, label: value }))}
          value={shownPlace}
          onChange={setPlace}
        />
      )}
      <View
        style={styles.panes}
        onLayout={onLayout}
      >
        {stocks.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Nothing here yet.</Text>
            <Text style={styles.emptyText}>
              Add what you want to keep stocked. Logging the behavior that uses it counts it down.
            </Text>
            <Button
              variant="primary"
              onPress={() => setSheet({ kind: 'add' })}
            >
              Add item
            </Button>
          </View>
        ) : (
          <ScrollView
            style={twoPane ? styles.listPane : styles.flex}
            contentContainerStyle={[styles.list, bottom]}
          >
            {groupStocks(shown).map(group => (
              <View
                key={group.title}
                style={styles.group}
              >
                <Text style={styles.section}>{group.title}</Text>
                {group.stocks.map(stock => (
                  <InventoryRow
                    key={stock.item.id}
                    stock={stock}
                    selected={open?.item.id === stock.item.id}
                    onPress={() => openItem(stock.item.id)}
                    onRestock={() => setSheet({ kind: 'restock', itemId: stock.item.id })}
                  />
                ))}
              </View>
            ))}
          </ScrollView>
        )}
        {open && (
          <ScrollView
            key={open.item.id}
            style={styles.detailPane}
            contentContainerStyle={[styles.detail, bottom]}
          >
            <InventoryItemDetail
              stock={open}
              showName
              right={
                <Button
                  variant="icon"
                  onPress={() => setSheet({ kind: 'edit', itemId: open.item.id })}
                  accessibilityLabel="Edit item"
                >
                  <Ionicons
                    name="create-outline"
                    size={22}
                    color={Colors.text.secondary}
                  />
                </Button>
              }
              onRestock={() => setSheet({ kind: 'restock', itemId: open.item.id })}
              onCount={() => setSheet({ kind: 'count', itemId: open.item.id })}
            />
          </ScrollView>
        )}
      </View>
      <UndoToast />
      {sheet?.kind === 'add' && (
        <InventoryItemForm
          defaultPlace={shownPlace === ALL_PLACES ? '' : shownPlace}
          onClose={close}
          onAdded={itemId => {
            setPlace(ALL_PLACES);
            setOpenId(itemId);
          }}
        />
      )}
      {sheetStock && sheet?.kind === 'edit' && (
        <InventoryItemForm
          item={sheetStock.item}
          onClose={close}
        />
      )}
      {sheetStock && sheet?.kind === 'restock' && (
        <RestockSheet
          stock={sheetStock}
          onClose={close}
        />
      )}
      {sheetStock && sheet?.kind === 'count' && (
        <CountSheet
          stock={sheetStock}
          onClose={close}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  flex: { flex: 1 },
  panes: { flex: 1, flexDirection: 'row' },
  listPane: { flexGrow: 0, flexShrink: 0, width: LIST_PANE_WIDTH },
  list: { paddingHorizontal: 16, gap: 8 },
  group: { gap: 8 },
  section: { color: Colors.text.muted, fontSize: 13, fontWeight: '600', paddingTop: 6 },
  detailPane: { flex: 1, borderLeftWidth: 1, borderLeftColor: Colors.bg.input },
  detail: { paddingHorizontal: 24, paddingTop: 6, width: '100%', maxWidth: 720 },
  empty: { flex: 1, alignItems: 'center', gap: 10, paddingHorizontal: 32, paddingTop: 48 },
  emptyTitle: { color: Colors.text.primary, fontSize: 17, fontWeight: '700' },
  emptyText: { color: Colors.text.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', maxWidth: 340 },
});
