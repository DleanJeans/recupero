import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../../utils/colors';
import type { IconValue } from '../../utils/icon-utils';
import { AppIcon } from '../app-icon';
import { LevelBar } from '../level-bar';
import { Text } from '../text';

interface WidgetBarRowProps {
  icon: IconValue;
  label: string;
  ratio: number;
  tick?: number;
  value: string;
  color: string;
  /** Narrower labels leave more room for the bar. */
  labelWidth?: number;
}

/** One line of a widget: icon, name, bar and value. */
export function WidgetBarRow({ icon, label, ratio, tick, value, color, labelWidth = 84 }: WidgetBarRowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.icon}>
        <AppIcon
          value={icon}
          size={15}
        />
      </View>
      <Text
        style={[styles.label, { width: labelWidth }]}
        numberOfLines={1}
      >
        {label}
      </Text>
      <LevelBar
        ratio={ratio}
        tick={tick}
        color={color}
        style={styles.bar}
      />
      <Text
        style={[styles.value, { color }]}
        numberOfLines={1}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  icon: { width: 22, alignItems: 'center' },
  label: { color: Colors.text.primary, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  bar: { flex: 1, minWidth: 24 },
  value: { minWidth: 38, flexShrink: 0, textAlign: 'right', fontSize: 13, fontWeight: '700' },
});
