import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../../utils/colors';
import type { IconValue } from '../../utils/icon-utils';
import { AppIcon } from '../app-icon';
import { Text } from '../text';

interface WidgetTitleProps {
  icon: IconValue;
  title: string;
  /** Short text at the right, e.g. "3 low". */
  right?: string;
}

/** The small heading of a widget. */
export function WidgetTitle({ icon, title, right }: WidgetTitleProps) {
  return (
    <View style={styles.row}>
      <AppIcon
        value={icon}
        size={13}
      />
      <Text
        style={styles.title}
        numberOfLines={1}
      >
        {title}
      </Text>
      {right ? (
        <Text
          style={styles.right}
          numberOfLines={1}
        >
          {right}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 18 },
  title: { flex: 1, color: Colors.text.light, fontSize: 13, fontWeight: '600' },
  right: { flexShrink: 0, color: Colors.text.muted, fontSize: 13, fontWeight: '600' },
});
