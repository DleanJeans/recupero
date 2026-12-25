import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useInventoryStock } from '../../../hooks/use-inventory-stock';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useSettingsStore } from '../../../store/settings-store';
import type { DashboardWidget } from '../../../types/dashboard';
import type { RootStackParamList } from '../../../types/navigation';
import type { TaskEntry } from '../../../types/task';
import { Colors } from '../../../utils/colors';
import { getDashboardTasks } from '../../../utils/dashboard-task-utils';
import { toDateString } from '../../../utils/date-utils';
import { openRestockForTask } from '../../../utils/inventory-actions';
import { formatStock } from '../../../utils/inventory-utils';
import { prepareTimedTaskFinish } from '../../../utils/task-finish-utils';
import { formatStartTime } from '../../../utils/task-schedule-utils';
import { isTaskCompleteOnDate } from '../../../utils/task-utils';
import { Text } from '../../text';
import { WidgetHint } from '../widget-hint';
import { widgetStyles } from '../widget-styles';
import { WidgetTitle } from '../widget-title';

const ROWS = { small: 2, wide: 2, large: 6 } as const;

/** Things to buy, then today's tasks. Tapping one ticks it. */
export function TasksWidget({ widget }: { widget: DashboardWidget }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const tasks = useBehaviorStore(state => state.tasks);
  const behaviors = useBehaviorStore(state => state.behaviors);
  const toggleTaskCompletion = useBehaviorStore(state => state.toggleTaskCompletion);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const stocks = useInventoryStock();
  const today = toDateString(new Date(), dayCutoffHour);
  const shown = useMemo(
    () => getDashboardTasks(tasks, behaviors, today, dayCutoffHour),
    [tasks, behaviors, today, dayCutoffHour],
  );
  const open = shown.filter(task => !isTaskCompleteOnDate(task, today)).length;

  const toggle = (task: TaskEntry) => {
    if (!isTaskCompleteOnDate(task, today)) {
      if (openRestockForTask(task, navigation)) return;
      if (prepareTimedTaskFinish(task.id, today)) {
        navigation.navigate('Timer');
        return;
      }
    }
    toggleTaskCompletion(task.id, today);
  };
  const getNote = (task: TaskEntry) => {
    const stock = task.inventoryItemId && stocks.find(({ item }) => item.id === task.inventoryItemId);
    if (stock) return formatStock(stock);
    return task.startTime ? formatStartTime(task.startTime) : '';
  };

  return (
    <>
      <Pressable
        onPress={() => navigation.navigate('Tasks')}
        accessibilityRole="button"
        accessibilityLabel={`Tasks, ${open} left`}
        hitSlop={8}
      >
        <WidgetTitle
          icon="✅"
          title="Tasks"
          right={`${open} left`}
        />
      </Pressable>
      {shown.length === 0 ? (
        <WidgetHint>Nothing to do today.</WidgetHint>
      ) : (
        <View style={styles.list}>
          {shown.slice(0, ROWS[widget.size]).map(task => {
            const done = isTaskCompleteOnDate(task, today);
            const note = getNote(task);
            return (
              <Pressable
                key={task.id}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                onPress={() => toggle(task)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: done }}
                accessibilityLabel={task.title}
              >
                <View style={[styles.check, done && styles.checkDone]}>
                  {done && (
                    <Ionicons
                      name="checkmark"
                      size={14}
                      color={Colors.bg.black}
                    />
                  )}
                </View>
                <Text
                  style={[styles.label, done && styles.labelDone]}
                  numberOfLines={1}
                >
                  {task.title}
                </Text>
                {note ? (
                  <Text
                    style={[widgetStyles.sub, styles.note]}
                    numberOfLines={1}
                  >
                    {note}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, paddingTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 35 },
  pressed: { opacity: 0.6 },
  check: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.text.faint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkDone: { backgroundColor: Colors.type.desirable, borderColor: Colors.type.desirable },
  label: { flex: 1, color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
  labelDone: { color: Colors.text.faint, textDecorationLine: 'line-through' },
  note: { flexShrink: 0 },
});
