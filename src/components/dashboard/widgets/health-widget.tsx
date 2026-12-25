import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, View } from 'react-native';
import { useHealthBars } from '../../../hooks/use-health-bars';
import { useHealthBarsStore } from '../../../store/health-bars-store';
import type { DashboardWidget } from '../../../types/dashboard';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { getHealthTone, HEALTH_BAR_IDS, HEALTH_BAR_INFO, MAX_HEALTH } from '../../../utils/health-bar-utils';
import { HEALTH_TONE_COLORS } from '../../health/health-colors';
import { WidgetBarRow } from '../widget-bar-row';
import { WidgetHint } from '../widget-hint';
import { widgetStyles } from '../widget-styles';
import { WidgetTitle } from '../widget-title';

/** The Mind and Body health bars. */
export function HealthWidget({ widget }: { widget: DashboardWidget }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const enabled = useHealthBarsStore(state => state.enabled);
  const snapshot = useHealthBars();
  if (!enabled) {
    return (
      <>
        <WidgetTitle
          icon="🧠"
          title="Mind and Body"
        />
        <WidgetHint>Health bars are off in Needs settings.</WidgetHint>
      </>
    );
  }
  return (
    <View style={widgetStyles.rows}>
      {HEALTH_BAR_IDS.map(bar => {
        const hp = snapshot?.health[bar].hp;
        return (
          <Pressable
            key={bar}
            onPress={() => navigation.navigate('Health', { bar })}
            accessibilityRole="button"
            accessibilityLabel={`${HEALTH_BAR_INFO[bar].label} health`}
            hitSlop={6}
          >
            <WidgetBarRow
              icon={HEALTH_BAR_INFO[bar].emoji}
              label={HEALTH_BAR_INFO[bar].label}
              labelWidth={widget.size === 'small' ? 36 : 44}
              ratio={(hp ?? 0) / MAX_HEALTH}
              value={hp == null ? '–' : String(Math.round(hp))}
              color={hp == null ? Colors.text.faint : HEALTH_TONE_COLORS[getHealthTone(hp)]}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
