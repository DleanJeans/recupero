import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, View } from 'react-native';
import { useInventoryStock } from '../../../hooks/use-inventory-stock';
import type { DashboardWidget } from '../../../types/dashboard';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { formatStock, getLowAmount, getStockColor } from '../../../utils/inventory-utils';
import { Text } from '../../text';
import { WidgetBarRow } from '../widget-bar-row';
import { WidgetHint } from '../widget-hint';
import { widgetStyles } from '../widget-styles';
import { WidgetTitle } from '../widget-title';
import { WidgetValue } from '../widget-value';

const ROWS = { small: 0, wide: 2, large: 6 } as const;

/** What runs out next. Opens Inventory. */
export function SuppliesWidget({ widget }: { widget: DashboardWidget }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const stocks = useInventoryStock();
  const low = stocks.filter(stock => stock.low);
  const shown = stocks.filter(stock => stock.low || stock.item.behaviorId).slice(0, ROWS[widget.size]);
  const small = widget.size === 'small';

  return (
    <Pressable
      style={widgetStyles.fill}
      onPress={() => navigation.navigate('Inventory')}
      accessibilityRole="button"
      accessibilityLabel={`Supplies, ${low.length} low`}
    >
      <WidgetTitle
        icon="📦"
        title="Supplies"
        right={small || stocks.length === 0 ? undefined : low.length > 0 ? `${low.length} low` : 'All stocked'}
      />
      {stocks.length === 0 ? (
        <WidgetHint>Add what you want to keep stocked.</WidgetHint>
      ) : small ? (
        <>
          <WidgetValue
            value={`${low.length} low`}
            color={low.length > 0 ? Colors.type.neutral : Colors.type.desirable}
          />
          <Text
            style={widgetStyles.sub}
            numberOfLines={1}
          >
            {low.length > 0 ? `${low[0].item.name} first` : 'Nothing to buy'}
          </Text>
        </>
      ) : (
        <View style={widgetStyles.rows}>
          {shown.map(stock => {
            const lowAmount = getLowAmount(stock);
            return (
              <WidgetBarRow
                key={stock.item.id}
                icon={stock.item.emoji}
                label={stock.item.name}
                labelWidth={100}
                ratio={stock.left / stock.item.full}
                tick={lowAmount != null ? lowAmount / stock.item.full : undefined}
                value={formatStock(stock)}
                color={getStockColor(stock)}
              />
            );
          })}
        </View>
      )}
    </Pressable>
  );
}
