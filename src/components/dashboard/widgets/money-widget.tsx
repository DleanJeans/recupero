import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { Pressable } from 'react-native';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useSettingsStore } from '../../../store/settings-store';
import { useShopStore } from '../../../store/shop-store';
import type { RootStackParamList } from '../../../types/navigation';
import { formatVnd, getMoneyBalance } from '../../../utils/money-utils';
import { Text } from '../../text';
import { widgetStyles } from '../widget-styles';
import { WidgetTitle } from '../widget-title';
import { WidgetValue } from '../widget-value';

/** The reward balance. Opens the Shop. */
export function MoneyWidget() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const behaviors = useBehaviorStore(state => state.behaviors);
  const tasks = useBehaviorStore(state => state.tasks);
  const purchases = useShopStore(state => state.purchases);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const balance = useMemo(
    () => getMoneyBalance(behaviors, purchases, tasks, dayCutoffHour),
    [behaviors, purchases, tasks, dayCutoffHour],
  );
  return (
    <Pressable
      style={widgetStyles.fill}
      onPress={() => navigation.navigate('Shop')}
      accessibilityRole="button"
      accessibilityLabel={`Balance ${formatVnd(balance)}`}
    >
      <WidgetTitle
        icon="💰"
        title="Balance"
      />
      <WidgetValue
        value={formatVnd(balance)}
        size={22}
      />
      <Text
        style={widgetStyles.sub}
        numberOfLines={1}
      >
        To spend in the Shop
      </Text>
    </Pressable>
  );
}
