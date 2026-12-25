import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable } from 'react-native';
import { useCopingUrges } from '../../../hooks/use-coping-urges';
import { useSettingsStore } from '../../../store/settings-store';
import type { DashboardWidget } from '../../../types/dashboard';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { getUrgeTone, type UrgeTone } from '../../../utils/urge-utils';
import { LevelBar } from '../../level-bar';
import { WidgetHint } from '../widget-hint';
import { widgetStyles } from '../widget-styles';
import { WidgetTitle } from '../widget-title';
import { WidgetValue } from '../widget-value';

const TONE_COLORS: Record<UrgeTone, string> = {
  past: Colors.type.undesirable,
  near: Colors.type.neutral,
  calm: Colors.type.desirable,
};

/** How strong one craving is now. Without a pick, the strongest. */
export function UrgeWidget({ widget }: { widget: DashboardWidget }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const hidePrivate = useSettingsStore(state => state.hidePrivate);
  const { items } = useCopingUrges();
  const shown = items.filter(item => !(hidePrivate && item.behavior.private));
  const item = widget.target ? shown.find(({ behavior }) => behavior.id === widget.target) : shown[0];
  if (!item) {
    return (
      <>
        <WidgetTitle
          icon="🔥"
          title="Craving"
        />
        <WidgetHint>Add one on Cravings.</WidgetHint>
      </>
    );
  }
  const color = TONE_COLORS[getUrgeTone(item.state.level, item.urge.line)];
  return (
    <Pressable
      style={widgetStyles.fill}
      onPress={() => navigation.navigate('Urge', { behaviorId: item.behavior.id })}
      accessibilityRole="button"
      accessibilityLabel={`${item.behavior.name} ${Math.round(item.state.level)}%`}
    >
      <WidgetTitle
        icon={item.behavior.icon || '🔥'}
        title={item.behavior.name}
      />
      <WidgetValue
        value={`${Math.round(item.state.level)}%`}
        color={color}
      />
      <LevelBar
        ratio={item.state.level / 100}
        tick={item.urge.line / 100}
        color={color}
        style={widgetStyles.bottomBar}
      />
    </Pressable>
  );
}
