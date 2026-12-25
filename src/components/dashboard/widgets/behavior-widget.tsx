import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useInventoryStock } from '../../../hooks/use-inventory-stock';
import { useMinuteTick } from '../../../hooks/use-minute-tick';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useInventoryStore } from '../../../store/inventory-store';
import { useSettingsStore } from '../../../store/settings-store';
import { useUndoToastStore } from '../../../store/undo-toast-store';
import type { DashboardWidget } from '../../../types/dashboard';
import type { RootStackParamList } from '../../../types/navigation';
import { buildQuickLogMetadata } from '../../../utils/checklist-utils';
import { Colors } from '../../../utils/colors';
import { pickWidgetBehavior } from '../../../utils/dashboard-behavior-utils';
import { formatAmount, getInventoryStock } from '../../../utils/inventory-utils';
import { prefersTimer } from '../../../utils/log-action-utils';
import { formatElapsedNumeric } from '../../../utils/time-utils';
import { Button } from '../../button';
import { Text } from '../../text';
import { WidgetHint } from '../widget-hint';
import { widgetStyles } from '../widget-styles';
import { WidgetTitle } from '../widget-title';

/** One behavior with a Log button that logs it right away. Behaviors that are usually timed open their log form. */
export function BehaviorWidget({ widget }: { widget: DashboardWidget }) {
  useMinuteTick();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const behaviors = useBehaviorStore(state => state.behaviors);
  const hidePrivate = useSettingsStore(state => state.hidePrivate);
  const showUndo = useUndoToastStore(state => state.show);
  const stocks = useInventoryStock();
  const behavior = pickWidgetBehavior(behaviors, widget.target, hidePrivate);
  if (!behavior) {
    return (
      <>
        <WidgetTitle
          icon="⏱️"
          title="Log"
        />
        <WidgetHint>{widget.target ? 'This behavior is hidden or deleted.' : 'Add a behavior first.'}</WidgetHint>
      </>
    );
  }
  const used = stocks.filter(({ item }) => item.behaviorId === behavior.id);
  const last = behavior.lastTimestamp == null ? 'Never logged' : formatElapsedNumeric(behavior.lastTimestamp);

  const log = () => {
    if (prefersTimer(behavior)) {
      navigation.navigate('BehaviorLog', { behaviorId: behavior.id, initialMode: 'log' });
      return;
    }
    const { categories, logBehavior, logMeal } = useBehaviorStore.getState();
    const logId = behavior.meal
      ? logMeal(behavior.id)
      : logBehavior(behavior.id, Date.now(), buildQuickLogMetadata(behavior, categories));
    const byId = new Map(useBehaviorStore.getState().behaviors.map(entry => [entry.id, entry]));
    const { changes } = useInventoryStore.getState();
    const left = used.map(({ item }) => {
      const stock = getInventoryStock(item, changes, byId, Date.now());
      return `${item.name}: ${formatAmount(stock.left)} ${item.unit} left`;
    });
    showUndo({
      title: `${behavior.name} logged`,
      body: left.length > 0 ? left.join(' · ') : undefined,
      onUndo: () => useBehaviorStore.getState().removeLog(behavior.id, logId),
    });
  };

  const [supply] = used;
  const detail =
    widget.size === 'wide' && supply
      ? `Uses ${formatAmount(supply.item.perLog)} ${supply.item.unit} of ${supply.item.name}, ${formatAmount(supply.left)} left`
      : last;
  return (
    <>
      <Pressable
        onPress={() => navigation.navigate('BehaviorLog', { behaviorId: behavior.id, initialMode: 'details' })}
        accessibilityRole="button"
        accessibilityLabel={`${behavior.name}, ${last}`}
      >
        <WidgetTitle
          icon={behavior.icon || '⏱️'}
          title={behavior.name}
          right={widget.size === 'wide' && supply ? last : undefined}
        />
        <Text
          style={widgetStyles.sub}
          numberOfLines={1}
        >
          {detail}
        </Text>
      </Pressable>
      <Button
        variant="primary"
        style={styles.button}
        onPress={log}
        accessibilityLabel={`Log ${behavior.name}`}
      >
        <Text style={styles.buttonText}>Log</Text>
      </Button>
    </>
  );
}

const styles = StyleSheet.create({
  button: { marginTop: 'auto', height: 44, borderRadius: 12, justifyContent: 'center', paddingVertical: 0 },
  buttonText: { color: Colors.bg.black, fontSize: 14, fontWeight: '700' },
});
