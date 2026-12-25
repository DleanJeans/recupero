import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable } from 'react-native';
import { useSunlight } from '../../../hooks/use-sunlight';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { LevelBar } from '../../level-bar';
import { SUNLIGHT_COLOR } from '../../needs/sunlight-bar-row';
import { WidgetHint } from '../widget-hint';
import { widgetStyles } from '../widget-styles';
import { WidgetTitle } from '../widget-title';
import { WidgetValue } from '../widget-value';

/** Minutes outside in daylight today. */
export function SunlightWidget() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { enabled, today, goalMinutes } = useSunlight();
  return (
    <Pressable
      style={widgetStyles.fill}
      onPress={() => navigation.navigate('Sunlight')}
      accessibilityRole="button"
      accessibilityLabel={`Sunlight ${today.minutes} of ${goalMinutes} minutes`}
    >
      <WidgetTitle
        icon="☀️"
        title="Sunlight"
      />
      {enabled ? (
        <>
          <WidgetValue
            value={String(today.minutes)}
            unit={` / ${goalMinutes}m`}
          />
          <LevelBar
            ratio={goalMinutes > 0 ? today.minutes / goalMinutes : 0}
            color={today.minutes >= goalMinutes ? Colors.type.desirable : SUNLIGHT_COLOR}
            style={widgetStyles.bottomBar}
          />
        </>
      ) : (
        <WidgetHint>Sunlight tracking is off.</WidgetHint>
      )}
    </Pressable>
  );
}
