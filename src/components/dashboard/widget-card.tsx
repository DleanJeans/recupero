import React from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import type { DashboardWidget } from '../../types/dashboard';
import { Colors } from '../../utils/colors';
import { WidgetContent } from './widget-content';

interface WidgetCardProps {
  widget: DashboardWidget;
  /** Shows the widget without letting it be tapped, while editing and in the "Add a widget" list. */
  inert?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** The rounded card around a widget. */
export function WidgetCard({ widget, inert, style }: WidgetCardProps) {
  return (
    <View
      style={[styles.card, inert && styles.inert, style]}
      aria-hidden={inert}
      importantForAccessibility={inert ? 'no-hide-descendants' : 'auto'}
    >
      <WidgetContent widget={widget} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, backgroundColor: Colors.bg.card, borderRadius: 16, padding: 12, overflow: 'hidden' },
  inert: { pointerEvents: 'none' },
});
