import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useDailyGoals } from '../../../hooks/use-daily-goals';
import type { DashboardWidget } from '../../../types/dashboard';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { getGoalKey } from '../../../utils/dashboard-goal-utils';
import { formatGoalNumber } from '../../../utils/weekly-goal-format';
import { LevelBar } from '../../level-bar';
import { Text } from '../../text';
import { WidgetHint } from '../widget-hint';
import { widgetStyles } from '../widget-styles';
import { WidgetTitle } from '../widget-title';
import { WidgetValue } from '../widget-value';

/** Today's progress on one daily goal; the wide one adds the last 7 days. */
export function GoalWidget({ widget }: { widget: DashboardWidget }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const goals = useDailyGoals();
  const goal = widget.target ? goals.find(item => getGoalKey(item) === widget.target) : goals[0];
  if (!goal) {
    return (
      <>
        <WidgetTitle
          icon="🎯"
          title="Daily goal"
        />
        <WidgetHint>Set a daily goal on a category's field.</WidgetHint>
      </>
    );
  }
  const today = goal.days[goal.days.length - 1].value;
  const unit = goal.unit ? ` ${goal.unit}` : '';
  const most = Math.max(goal.goal, ...goal.days.map(day => day.value));
  const progress = (
    <LevelBar
      ratio={today / goal.goal}
      color={Colors.type.desirable}
      style={widgetStyles.bottomBar}
    />
  );
  if (widget.size === 'small') {
    return (
      <Pressable
        style={widgetStyles.fill}
        onPress={() => navigation.navigate('Day')}
      >
        <WidgetTitle
          icon="🎯"
          title={goal.label}
        />
        <WidgetValue
          value={formatGoalNumber(today)}
          unit={unit}
        />
        <Text
          style={widgetStyles.sub}
          numberOfLines={1}
        >
          {`of ${formatGoalNumber(goal.goal)}${unit}`}
        </Text>
        {progress}
      </Pressable>
    );
  }
  return (
    <Pressable
      style={styles.wide}
      onPress={() => navigation.navigate('Day')}
    >
      <View style={styles.left}>
        <WidgetTitle
          icon="🎯"
          title={goal.label}
        />
        <WidgetValue
          value={formatGoalNumber(today)}
          unit={` / ${formatGoalNumber(goal.goal)}${unit}`}
        />
        {progress}
      </View>
      <View style={styles.week}>
        <Text style={[widgetStyles.sub, styles.weekLabel]}>7 days</Text>
        <View style={styles.bars}>
          {goal.days.map(day => (
            <View
              key={day.date}
              style={[
                styles.day,
                {
                  height: `${Math.max(3, (day.value / most) * 100)}%`,
                  backgroundColor: day.value >= goal.goal ? Colors.type.desirable : Colors.type.neutral,
                },
              ]}
            />
          ))}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wide: { flex: 1, flexDirection: 'row', gap: 16 },
  left: { flex: 1 },
  week: { flex: 0.7 },
  weekLabel: { textAlign: 'right' },
  bars: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 4, marginTop: 8 },
  day: { flex: 1, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
});
