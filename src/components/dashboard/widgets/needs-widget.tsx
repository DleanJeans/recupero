import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, View } from 'react-native';
import { useNeedLevels } from '../../../hooks/use-need-levels';
import type { DashboardWidget } from '../../../types/dashboard';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { getNeedLevelTone, NEED_INFO } from '../../../utils/need-utils';
import { LevelBar } from '../../level-bar';
import { NEED_TONE_COLORS } from '../../needs/need-bar-row';
import { WidgetBarRow } from '../widget-bar-row';
import { WidgetHint } from '../widget-hint';
import { widgetStyles } from '../widget-styles';
import { WidgetTitle } from '../widget-title';
import { WidgetValue } from '../widget-value';

const ROWS = { small: 1, wide: 3, large: 7 } as const;

/** The emptiest needs first. */
export function NeedsWidget({ widget }: { widget: DashboardWidget }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { needs } = useNeedLevels();
  const shown = needs
    .filter(need => need.level != null && need.pause == null && (!widget.needIds || widget.needIds.includes(need.id)))
    .sort((a, b) => (a.level ?? 0) - (b.level ?? 0))
    .slice(0, ROWS[widget.size])
    .map(need => {
      const level = need.level ?? 0;
      return {
        id: need.id,
        level,
        tick: need.config.cravingLine / 100,
        color: NEED_TONE_COLORS[getNeedLevelTone(level, need.config.cravingLine)],
        info: NEED_INFO[need.id],
      };
    });
  const open = (needId: string) =>
    needId === 'tidiness' ? navigation.navigate('Tidiness') : navigation.navigate('Need', { needId });

  if (shown.length === 0) {
    return (
      <>
        <WidgetTitle
          icon="🫀"
          title="Needs"
        />
        <WidgetHint>No need levels yet.</WidgetHint>
      </>
    );
  }
  if (widget.size === 'small') {
    const [need] = shown;
    return (
      <Pressable
        style={widgetStyles.fill}
        onPress={() => open(need.id)}
      >
        <WidgetTitle
          icon={need.info.emoji}
          title={need.info.label}
        />
        <WidgetValue
          value={`${Math.round(need.level)}%`}
          color={need.color}
        />
        <LevelBar
          ratio={need.level / 100}
          tick={need.tick}
          color={need.color}
          style={widgetStyles.bottomBar}
        />
      </Pressable>
    );
  }
  return (
    <View style={widgetStyles.rows}>
      {shown.map(need => (
        <Pressable
          key={need.id}
          onPress={() => open(need.id)}
          accessibilityRole="button"
          accessibilityLabel={`${need.info.label} ${Math.round(need.level)}%`}
          hitSlop={4}
        >
          <WidgetBarRow
            icon={need.info.emoji}
            label={need.info.label}
            ratio={need.level / 100}
            tick={need.tick}
            value={`${Math.round(need.level)}%`}
            color={need.color ?? Colors.text.faint}
          />
        </Pressable>
      ))}
    </View>
  );
}
